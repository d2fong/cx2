// The fast path for FL-6 unique keys (spec/core.md section 4). After `JSON.parse` accepts a text, every ':'
// outside a string separates one object member. `JSON.parse` keeps one
// property per distinct key (escaped or not, `__proto__` included), so the
// outside-string colon count equals the parsed own-property count exactly
// when no object repeats a key. readSpec compares the two and runs the full
// scan (findDuplicateKeys) only when they differ.
//
// The colon count runs in a small inline WebAssembly module with 128-bit
// SIMD. The bytes stream through its one 64 KB page; the string and escape
// state carries across chunks. A 16-byte vector with no backslash and no
// pending escape takes the vector path: quote and colon bitmasks, a prefix
// XOR of the quote mask for the inside-string bits, and a popcount. Any
// other vector, and the tail under 16 bytes, takes a byte loop.

/** The WebAssembly API this file uses; the core tsconfig has no DOM lib. */
interface WasmApi {
  validate(bytes: Uint8Array): boolean
  Module: new (bytes: Uint8Array) => object
  Instance: new (module: object) => { exports: Record<string, unknown> }
}

/** Counts outside-string colons in one chunk at a time. */
export interface ColonScanner {
  /** Clears the string and escape state before a new document. */
  reset(): void
  /** The chunk buffer: at most CHUNK bytes. */
  readonly memory: Uint8Array
  /** Counts the colons in the first `length` bytes of `memory`. */
  scan(length: number): number
}

/** One WebAssembly page. */
export const CHUNK = 65536

const I32 = 0x7f
const V128 = 0x7b
const VOID = 0x40

function uleb(n: number): number[] {
  const out: number[] = []
  do {
    let b = n & 0x7f
    n >>>= 7
    if (n !== 0) b |= 0x80
    out.push(b)
  } while (n !== 0)
  return out
}

function sleb(n: number): number[] {
  const out: number[] = []
  for (;;) {
    const b = n & 0x7f
    n >>= 7
    if ((n === 0 && (b & 0x40) === 0) || (n === -1 && (b & 0x40) !== 0)) {
      out.push(b)
      return out
    }
    out.push(b | 0x80)
  }
}

function vec(items: number[][]): number[] {
  return [...uleb(items.length), ...items.flat()]
}

function section(id: number, content: number[]): number[] {
  return [id, ...uleb(content.length), ...content]
}

function name(text: string): number[] {
  return [...uleb(text.length), ...[...text].map((c) => c.charCodeAt(0))]
}

/** A function body: local declarations as [count, type] pairs, then code. */
function body(locals: [number, number][], code: number[]): number[] {
  const content = [...vec(locals.map(([n, t]) => [...uleb(n), t])), ...code]
  return [...uleb(content.length + 1), ...content, 0x0b]
}

const get = (i: number): number[] => [0x20, i]
const set = (i: number): number[] => [0x21, i]
const gget = (i: number): number[] => [0x23, i]
const gset = (i: number): number[] => [0x24, i]
const i32 = (n: number): number[] => [0x41, ...sleb(n)]
const ADD = 0x6a
const SUB = 0x6b
const AND = 0x71
const XOR = 0x73
const SHL = 0x74
const EQ = 0x46
const NE = 0x47
const GT_U = 0x4b
const GE_U = 0x4f
const POPCNT = 0x69
const OR = 0x72
const BLOCK = [0x02, VOID]
const LOOP = [0x03, VOID]
const IF = [0x04, VOID]
const ELSE = 0x05
const END = 0x0b
const br = (d: number): number[] => [0x0c, d]
const brIf = (d: number): number[] => [0x0d, d]
const call = (f: number): number[] => [0x10, f]
const LOAD8 = [0x2d, 0, 0]
const V128_LOAD = [0xfd, 0x00, 4, 0]
const splat = (b: number): number[] => [
  0xfd,
  0x0c,
  ...new Array<number>(16).fill(b),
]
const I8X16_EQ = [0xfd, 0x23]
const BITMASK = [0xfd, ...uleb(100)]

// Globals: 0 inside a string, 1 after a backslash in a string.

// Function 0, bytes(p, end) -> colons: the byte loop over [p, end).
// Locals: 2 count, 3 byte, 4 in string, 5 escaped.
const byteLoop = body(
  [[4, I32]],
  [
    ...gget(0),
    ...set(4),
    ...gget(1),
    ...set(5),
    ...BLOCK,
    ...LOOP,
    ...get(0),
    ...get(1),
    GE_U,
    ...brIf(1),
    ...get(0),
    ...LOAD8,
    ...set(3),
    ...get(0),
    ...i32(1),
    ADD,
    ...set(0),
    ...get(5),
    ...IF,
    ...i32(0),
    ...set(5),
    ...br(1),
    END,
    ...get(4),
    ...IF,
    ...get(3),
    ...i32(0x5c),
    EQ,
    ...set(5),
    ...get(3),
    ...i32(0x22),
    NE,
    ...set(4),
    ELSE,
    ...get(3),
    ...i32(0x22),
    EQ,
    ...set(4),
    ...get(2),
    ...get(3),
    ...i32(0x3a),
    EQ,
    ADD,
    ...set(2),
    END,
    ...br(0),
    END,
    END,
    ...get(4),
    ...gset(0),
    ...get(5),
    ...gset(1),
    ...get(2),
  ],
)

// Function 1, scan(length) -> colons.
// Locals: 1 position, 2 count, 3 quote mask, 4 colon mask, 5 prefix XOR,
// 6 the vector.
const prefix = (shift: number): number[] => [
  ...get(5),
  ...get(5),
  ...i32(shift),
  SHL,
  XOR,
  ...set(5),
]
const scan = body(
  [
    [5, I32],
    [1, V128],
  ],
  [
    ...BLOCK,
    ...LOOP,
    ...get(1),
    ...i32(16),
    ADD,
    ...get(0),
    GT_U,
    ...brIf(1),
    ...get(1),
    ...V128_LOAD,
    ...set(6),
    ...get(6),
    ...splat(0x5c),
    ...I8X16_EQ,
    ...BITMASK,
    ...gget(1),
    OR,
    ...IF,
    ...get(2),
    ...get(1),
    ...get(1),
    ...i32(16),
    ADD,
    ...call(0),
    ADD,
    ...set(2),
    ELSE,
    ...get(6),
    ...splat(0x22),
    ...I8X16_EQ,
    ...BITMASK,
    ...set(3),
    ...get(6),
    ...splat(0x3a),
    ...I8X16_EQ,
    ...BITMASK,
    ...set(4),
    ...get(3),
    ...set(5),
    ...prefix(1),
    ...prefix(2),
    ...prefix(4),
    ...prefix(8),
    // Bit k of the inside mask: the quote parity up to byte k, flipped
    // when the vector starts inside a string.
    ...get(2),
    ...get(4),
    ...get(5),
    ...i32(0),
    ...gget(0),
    SUB,
    XOR,
    ...i32(-1),
    XOR,
    AND,
    POPCNT,
    ADD,
    ...set(2),
    ...gget(0),
    ...get(3),
    POPCNT,
    ...i32(1),
    AND,
    XOR,
    ...gset(0),
    END,
    ...get(1),
    ...i32(16),
    ADD,
    ...set(1),
    ...br(0),
    END,
    END,
    ...get(2),
    ...get(1),
    ...get(0),
    ...call(0),
    ADD,
  ],
)

// Function 2, reset().
const reset = body([], [...i32(0), ...gset(0), ...i32(0), ...gset(1)])

const MODULE = new Uint8Array([
  0x00,
  0x61,
  0x73,
  0x6d,
  0x01,
  0x00,
  0x00,
  0x00,
  ...section(
    1,
    vec([
      [0x60, ...vec([[I32], [I32]]), ...vec([[I32]])],
      [0x60, ...vec([[I32]]), ...vec([[I32]])],
      [0x60, ...vec([]), ...vec([])],
    ]),
  ),
  ...section(3, vec([[0], [1], [2]])),
  ...section(5, vec([[0x01, 1, 1]])),
  ...section(
    6,
    vec([
      [I32, 1, ...i32(0), END],
      [I32, 1, ...i32(0), END],
    ]),
  ),
  ...section(
    7,
    vec([
      [...name('mem'), 2, 0],
      [...name('scan'), 0, 1],
      [...name('reset'), 0, 2],
    ]),
  ),
  ...section(10, vec([byteLoop, scan, reset])),
])

/** The module's bytes, for its size and for tests. */
export const COLON_MODULE: Uint8Array = MODULE

let cached: ColonScanner | null | undefined

/**
 * The WebAssembly colon scanner, or undefined where WebAssembly or its
 * 128-bit SIMD is missing. Built once.
 */
export function colonScanner(): ColonScanner | undefined {
  if (cached === undefined) cached = buildColonScanner() ?? null
  return cached ?? undefined
}

/** Builds a scanner against `api` (defaults to global `WebAssembly`), or returns undefined. */
export function buildColonScanner(
  api: WasmApi | null = (globalThis as unknown as { WebAssembly?: WasmApi })
    .WebAssembly ?? null,
): ColonScanner | undefined {
  try {
    if (api === null || !api.validate(MODULE)) return undefined
    const { exports } = new api.Instance(new api.Module(MODULE))
    const memory = new Uint8Array(
      (exports['mem'] as { buffer: ArrayBuffer }).buffer,
    )
    return {
      memory,
      reset: exports['reset'] as () => void,
      scan: exports['scan'] as (length: number) => number,
    }
  } catch {
    return undefined
  }
}

/** Whether `Object.prototype` has no enumerable property for `for...in`. */
export function prototypeClean(): boolean {
  return Object.keys(Object.prototype).length === 0
}

/**
 * The count of ':' bytes outside strings in JSON text, streamed through the
 * scanner `chunk` bytes at a time (at most CHUNK).
 */
export function outsideColons(
  scanner: ColonScanner,
  bytes: Uint8Array,
  chunk = CHUNK,
): number {
  scanner.reset()
  const { memory } = scanner
  const n = bytes.length
  let total = 0
  for (let at = 0; at < n; at += chunk) {
    const end = Math.min(at + chunk, n)
    memory.set(bytes.subarray(at, end))
    total += scanner.scan(end - at)
  }
  return total
}

/** Nesting depth at which parsedKeys moves from recursion to a stack. */
const RECURSION_LIMIT = 1000

/**
 * The count of own properties over every object in a parsed JSON value.
 * Counts with `for...in`, so it is exact only while `Object.prototype` has
 * no enumerable property (prototypeClean).
 */
export function parsedKeys(value: unknown): number {
  return typeof value === 'object' && value !== null ? keysIn(value, 0) : 0
}

/** parsedKeys by recursion, for the common shallow document. */
function keysIn(v: object, depth: number): number {
  if (depth > RECURSION_LIMIT) return keysByStack(v)
  let total = 0
  if (Array.isArray(v)) {
    const list = v as unknown[]
    const n = list.length
    for (let k = 0; k < n; k++) {
      const item = list[k]
      if (typeof item === 'object' && item !== null) {
        total += keysIn(item, depth + 1)
      }
    }
    return total
  }
  const record = v as Record<string, unknown>
  for (const key in record) {
    total++
    const item = record[key]
    if (typeof item === 'object' && item !== null) {
      total += keysIn(item, depth + 1)
    }
  }
  return total
}

/** parsedKeys with an explicit stack: deep nesting keeps the call stack. */
function keysByStack(value: object): number {
  let total = 0
  const stack: unknown[] = [value]
  while (stack.length > 0) {
    const v = stack.pop()
    if (typeof v !== 'object' || v === null) continue
    if (Array.isArray(v)) {
      for (const item of v as unknown[]) {
        if (typeof item === 'object' && item !== null) stack.push(item)
      }
      continue
    }
    const record = v as Record<string, unknown>
    for (const key in record) {
      total++
      const item = record[key]
      if (typeof item === 'object' && item !== null) stack.push(item)
    }
  }
  return total
}
