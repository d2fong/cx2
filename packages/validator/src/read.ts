// The byte reader of the spec validator (T196). It checks the rules that need
// the raw bytes or the source text, before any value is read:
//
// - FL-8: UTF-8 with no byte order mark.
// - FL-1: text that `JSON.parse` refuses is not a JSON array.
// - FL-6: no JSON object repeats a key. `JSON.parse` keeps the last value,
//   so a duplicate is visible only in the text.
//
// Values come from native `JSON.parse`. A colon count then shows whether
// any object repeats a key (colons.ts, T207); only then does one scan of the
// bytes track the keys of each open object (findDuplicateKeys).

import {
  type ColonScanner,
  colonScanner,
  outsideColons,
  parsedKeys,
  prototypeClean,
} from './colons.ts'
import type { SpecDiagnostic } from './rules.ts'

export interface SpecRead {
  /** The parsed JSON; absent when the bytes are not UTF-8 or not JSON. */
  readonly value?: unknown
  readonly diagnostics: SpecDiagnostic[]
}

const QUOTE = 0x22
const BACKSLASH = 0x5c
const COMMA_BYTE = 0x2c
const OPEN_BRACE = 0x7b
const CLOSE_BRACE = 0x7d

/** Byte classes for the scan. 0 is a byte the scan steps over. */
const STRING = 1
const OPEN_OBJECT = 2
const OPEN_ARRAY = 3
const CLOSE_OBJECT = 4
const CLOSE_ARRAY = 5
const COMMA = 6
const CLASS = new Uint8Array(256)
CLASS[QUOTE] = STRING
CLASS[0x7b] = OPEN_OBJECT
CLASS[0x5b] = OPEN_ARRAY
CLASS[0x7d] = CLOSE_OBJECT
CLASS[0x5d] = CLOSE_ARRAY
CLASS[0x2c] = COMMA

/** Above this many keys an object's keys move from a list into a Set. */
const LIST_LIMIT = 16

const strict = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
/** For key bytes, already checked by `strict`. */
const loose = new TextDecoder()

function error(
  rule: SpecDiagnostic['rule'],
  path: string,
  message: string,
): SpecDiagnostic {
  return { rule, severity: 'error', path, message }
}

/** Reads CX2 bytes: checks FL-8, FL-1 and FL-6 and parses the JSON. */
export function readSpec(bytes: Uint8Array): SpecRead {
  const diagnostics: SpecDiagnostic[] = []
  let body = bytes
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    diagnostics.push(
      error('FL-8', '', 'The document starts with a UTF-8 byte order mark.'),
    )
    body = bytes.subarray(3)
  }
  const wide = utf16or32(bytes)
  if (wide !== undefined) {
    diagnostics.push(
      error('FL-8', '', `The document is encoded as ${wide}, not UTF-8.`),
    )
    return { diagnostics }
  }
  let text: string
  try {
    text = strict.decode(body)
  } catch {
    const offset = bytes.length - body.length + firstInvalidUtf8(body)
    diagnostics.push(
      error('FL-8', '', `The document is not valid UTF-8 at byte ${offset}.`),
    )
    return { diagnostics }
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : String(cause)
    diagnostics.push(error('FL-1', '', `The document is not JSON: ${reason}`))
    return { diagnostics }
  }
  checkDuplicateKeys(body, value, diagnostics, colonScanner())
  return { value, diagnostics }
}

/**
 * FL-6 on bytes `JSON.parse` accepted as `value`. With a scanner, the
 * outside-string colon count against the parsed key count decides whether
 * the full scan runs (colons.ts). Without one, the full scan always runs.
 */
export function checkDuplicateKeys(
  body: Uint8Array,
  value: unknown,
  out: SpecDiagnostic[],
  scanner: ColonScanner | undefined,
): void {
  if (
    scanner !== undefined &&
    prototypeClean() &&
    outsideColons(scanner, body) === parsedKeys(value)
  ) {
    return
  }
  findDuplicateKeys(body, out)
}

/**
 * The encoding named by a UTF-16 or UTF-32 byte order mark, or by the zero
 * bytes ASCII text has in those encodings (RFC 4627, section 3).
 */
function utf16or32(bytes: Uint8Array): string | undefined {
  const [b0, b1, b2, b3] = bytes
  if (b0 === 0xff && b1 === 0xfe) {
    return b2 === 0 && b3 === 0 ? 'UTF-32LE' : 'UTF-16LE'
  }
  if (b0 === 0xfe && b1 === 0xff) return 'UTF-16BE'
  if (b0 === 0 && b1 === 0 && b2 === 0xfe && b3 === 0xff) return 'UTF-32BE'
  if (bytes.length < 2) return undefined
  if (b0 === 0) return b1 === 0 ? 'UTF-32BE' : 'UTF-16BE'
  if (b1 === 0) return b2 === 0 && b3 === 0 ? 'UTF-32LE' : 'UTF-16LE'
  return undefined
}

/** The offset of the first byte that breaks UTF-8 (RFC 3629, section 4). */
export function firstInvalidUtf8(bytes: Uint8Array): number {
  const n = bytes.length
  let i = 0
  while (i < n) {
    const b = bytes[i] ?? 0
    if (b < 0x80) {
      i++
      continue
    }
    let length: number
    let low = 0x80
    let high = 0xbf
    if (b >= 0xc2 && b <= 0xdf) length = 2
    else if (b >= 0xe0 && b <= 0xef) {
      length = 3
      if (b === 0xe0) low = 0xa0
      if (b === 0xed) high = 0x9f
    } else if (b >= 0xf0 && b <= 0xf4) {
      length = 4
      if (b === 0xf0) low = 0x90
      if (b === 0xf4) high = 0x8f
    } else return i
    for (let k = 1; k < length; k++) {
      const c = bytes[i + k]
      if (c === undefined) return i
      const min = k === 1 ? low : 0x80
      const max = k === 1 ? high : 0xbf
      if (c < min || c > max) return i
    }
    i += length
  }
  return n
}

/** A key's name: its raw text between the quotes, with escapes decoded. */
function decodeKey(raw: string): string {
  return raw.includes('\\') ? (JSON.parse(`"${raw}"`) as string) : raw
}

function pointerToken(token: string): string {
  return token.replaceAll('~', '~0').replaceAll('/', '~1')
}

/** The index of the quote that closes the string opened at `open`. */
function stringEnd(bytes: Uint8Array, words: DataView, open: number): number {
  const n = bytes.length
  let j = open + 1
  // Four bytes per step until a word may hold a quote or a backslash: a
  // byte of `x ^ 0x22222222` or `x ^ 0x5c5c5c5c` is zero there. The zero-byte
  // test flags every word with a zero byte, so the byte loop below never
  // misses one.
  const last = n - 4
  while (j <= last) {
    const x = words.getUint32(j)
    const q = x ^ 0x22222222
    const b = x ^ 0x5c5c5c5c
    if ((((q - 0x01010101) & ~q) | ((b - 0x01010101) & ~b)) & 0x80808080) {
      break
    }
    j += 4
  }
  while (j < n) {
    const b = bytes[j] as number
    if (b === QUOTE) break
    j += b === BACKSLASH ? 2 : 1
  }
  return j
}

/**
 * Whether the bytes at `at` repeat the `length` bytes at `from`, then close
 * the string.
 */
function sameKey(
  bytes: Uint8Array,
  words: DataView,
  at: number,
  from: number,
  length: number,
): boolean {
  if (bytes[at + length] !== QUOTE) return false
  let k = 0
  // Four bytes per read; `at + length` is in bounds, so the last full word
  // ends at or before it.
  for (; k + 4 <= length; k += 4) {
    if (words.getUint32(at + k) !== words.getUint32(from + k)) return false
  }
  for (; k < length; k++) {
    if (bytes[at + k] !== bytes[from + k]) return false
  }
  return true
}

/**
 * A template: the keys of one object, as pairs of a key's first byte (after
 * the opening quote) and its length in bytes.
 */
type Spans = readonly number[]
const NO_KEYS: Spans = []

/**
 * Scans JSON bytes that `JSON.parse` accepted and reports FL-6 for each key
 * an object repeats, at the JSON Pointer of the repeated member.
 *
 * Objects at one depth mostly repeat one key sequence (every node, every
 * edge). Each depth keeps the key spans of the last object whose keys were
 * distinct, as its template. While an object's keys match the template's
 * bytes in order, they are distinct, and each check allocates nothing.
 * At the first mismatch the object falls back to a list of decoded names
 * (KeyLists). The open container's state sits in locals; a stack saves it
 * when a container opens inside it.
 */
function findDuplicateKeys(input: Uint8Array, out: SpecDiagnostic[]): void {
  // A plain view: the scan's loads then see one class whether the caller
  // passes a Uint8Array or a subclass such as Node's Buffer.
  const bytes = new Uint8Array(input.buffer, input.byteOffset, input.length)
  const words = new DataView(input.buffer, input.byteOffset, input.length)
  const lists = new KeyLists(bytes, out)
  /** Per depth: the template of the objects at that depth. */
  const templates: Spans[] = []
  // The saved state of each enclosing container, by depth.
  const savedObject: boolean[] = []
  const savedTemplate: Spans[] = []
  const savedPosition: number[] = []
  const savedOnTemplate: boolean[] = []
  // The open container.
  let inObject = false
  let template = NO_KEYS
  let position = 0
  let onTemplate = false
  let depth = -1
  let expectKey = false
  const n = bytes.length
  let i = 0
  while (i < n) {
    const c = bytes[i] as number
    // `c | 0x20` maps `[` onto `{` and `]` onto `}`, and no other byte onto
    // either.
    const folded = c | 0x20
    if (c === QUOTE) {
      if (!expectKey) {
        i = stringEnd(bytes, words, i) + 1
        continue
      }
      expectKey = false
      if (onTemplate) {
        const from = template[2 * position]
        if (from !== undefined) {
          const length = template[2 * position + 1] as number
          if (sameKey(bytes, words, i + 1, from, length)) {
            position++
            i += length + 2
            continue
          }
        }
        onTemplate = false
        lists.leaveTemplate(depth, template, position)
      }
      const end = stringEnd(bytes, words, i)
      lists.addKey(depth, i, end)
      i = end + 1
    } else if (c === COMMA_BYTE) {
      expectKey = inObject
      i++
    } else if (folded === OPEN_BRACE) {
      if (depth >= 0) {
        savedObject[depth] = inObject
        savedTemplate[depth] = template
        savedPosition[depth] = position
        savedOnTemplate[depth] = onTemplate
      }
      depth++
      inObject = c === OPEN_BRACE
      expectKey = inObject
      if (inObject) {
        template = templates[depth] ?? NO_KEYS
        position = 0
        onTemplate = true
        lists.open(depth)
      }
      i++
    } else if (folded === CLOSE_BRACE) {
      if (inObject && !onTemplate) {
        const keys = lists.distinct(depth)
        if (keys !== undefined) templates[depth] = keys
      }
      depth--
      if (depth >= 0) {
        inObject = savedObject[depth] as boolean
        template = savedTemplate[depth] as Spans
        position = savedPosition[depth] as number
        onTemplate = savedOnTemplate[depth] as boolean
      }
      expectKey = false
      i++
    } else {
      i++
    }
  }
}

/**
 * The keys of objects off their template, one slot per nesting depth,
 * reused by every object at that depth.
 */
class KeyLists {
  readonly bytes: Uint8Array
  readonly out: SpecDiagnostic[]
  /** No repeated key: the object may become a template. */
  readonly reusable: boolean[] = []
  /** The decoded names and the key spans so far. */
  readonly names: string[][] = []
  readonly spans: number[][] = []
  readonly sets: (Set<string> | undefined)[] = []

  constructor(bytes: Uint8Array, out: SpecDiagnostic[]) {
    this.bytes = bytes
    this.out = out
  }

  open(d: number): void {
    this.reusable[d] = true
  }

  /** The object at depth `d` leaves `template` before key `p`. */
  leaveTemplate(d: number, template: Spans, p: number): void {
    const prefix = template.slice(0, 2 * p)
    this.spans[d] = prefix
    const list: string[] = []
    for (let k = 0; k < prefix.length; k += 2) {
      const from = prefix[k] as number
      const to = from + (prefix[k + 1] as number)
      list.push(decodeKey(loose.decode(this.bytes.subarray(from, to))))
    }
    this.names[d] = list
    this.sets[d] = list.length > LIST_LIMIT ? new Set(list) : undefined
  }

  /** Records the key whose quotes are at `open` and `close`. */
  addKey(d: number, open: number, close: number): void {
    const name = decodeKey(loose.decode(this.bytes.subarray(open + 1, close)))
    const list = this.names[d] as string[]
    const set = this.sets[d]
    let seen: boolean
    if (set !== undefined) {
      seen = set.has(name)
      set.add(name)
    } else {
      seen = list.includes(name)
      list.push(name)
      if (list.length > LIST_LIMIT) this.sets[d] = new Set(list)
    }
    ;(this.spans[d] as number[]).push(open + 1, close - open - 1)
    if (seen) {
      this.reusable[d] = false
      const path = `${containerPath(this.bytes, open)}/${pointerToken(name)}`
      this.out.push(
        error('FL-6', path, `The object repeats the key "${name}".`),
      )
    }
  }

  /** The key spans of the closing object at depth `d`, if it may be reused. */
  distinct(d: number): Spans | undefined {
    return this.reusable[d] ? this.spans[d] : undefined
  }
}

/**
 * The JSON Pointer of the object that holds the key opening at `at`. A
 * second, plain scan from the start; it runs only for a repeated key.
 */
function containerPath(bytes: Uint8Array, at: number): string {
  const words = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const isObject: boolean[] = []
  const index: number[] = []
  const key: string[] = []
  let depth = -1
  let expectKey = false
  let i = 0
  while (i < at) {
    const kind = CLASS[bytes[i] as number] as number
    if (kind === STRING) {
      const end = stringEnd(bytes, words, i)
      if (expectKey) {
        key[depth] = decodeKey(loose.decode(bytes.subarray(i + 1, end)))
        expectKey = false
      }
      i = end
    } else if (kind === OPEN_OBJECT || kind === OPEN_ARRAY) {
      depth++
      isObject[depth] = kind === OPEN_OBJECT
      index[depth] = 0
      expectKey = kind === OPEN_OBJECT
    } else if (kind === CLOSE_OBJECT || kind === CLOSE_ARRAY) {
      depth--
      expectKey = false
    } else if (kind === COMMA) {
      if (isObject[depth]) expectKey = true
      else index[depth] = (index[depth] as number) + 1
    }
    i++
  }
  let path = ''
  for (let k = 0; k < depth; k++) {
    path += `/${isObject[k] ? pointerToken(key[k] as string) : index[k]}`
  }
  return path
}
