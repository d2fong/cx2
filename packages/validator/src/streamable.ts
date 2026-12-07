// The streamable profile (T199): SD-1..SD-7 of the vendored
// test/conformance/spec/streamable.md. validateSpec runs these on top of the
// core checks when the profile is 'streamable'. Every check guards the
// shapes it reads, so it runs on a document the core rejects.

import type { SpecDiagnostic, SpecRuleId } from './rules.ts'

type Json = Record<string, unknown>

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** One JSON Pointer token (RFC 6901). */
function token(key: string | number): string {
  return '/' + String(key).replaceAll('~', '~0').replaceAll('/', '~1')
}

function error(
  rule: SpecRuleId,
  path: string,
  message: string,
): SpecDiagnostic {
  return { rule, severity: 'error', path, message }
}

/** One aspect entry of the document: its index, name and array. */
interface Entry {
  readonly index: number
  readonly name: string
  readonly items: unknown
}

/** The entries of `doc` after the descriptor, one per aspect key. */
function entries(doc: readonly unknown[]): Entry[] {
  const list: Entry[] = []
  for (let index = 1; index < doc.length; index++) {
    const entry = doc[index]
    if (!isObject(entry)) continue
    for (const name in entry) list.push({ index, name, items: entry[name] })
  }
  return list
}

/** The index of the second `metaData` entry, or undefined. */
export function secondMetaData(doc: readonly unknown[]): number | undefined {
  let seen = 0
  for (const { index, name } of entries(doc)) {
    if (name === 'metaData' && ++seen === 2) return index
  }
  return undefined
}

export function checkStreamable(
  doc: readonly unknown[],
  out: SpecDiagnostic[],
): void {
  const list = entries(doc)
  checkStatus(doc, list, out)
  checkMetaData(list, out)
  checkOrder(list, out)
  checkFragments(doc, list, out)
  checkPositions(list, out)
}

/** SD-1: one terminal `status` holding one element with success true. */
function checkStatus(
  doc: readonly unknown[],
  list: readonly Entry[],
  out: SpecDiagnostic[],
): void {
  const last = doc.length - 1
  const lastEntry = doc[last]
  if (last < 1 || !isObject(lastEntry) || !('status' in lastEntry)) {
    out.push(error('SD-1', '', 'The last entry is not status.'))
  }
  for (const { index, name, items } of list) {
    if (name !== 'status') continue
    const path = token(index) + '/status'
    if (index !== last) {
      out.push(error('SD-1', path, 'A status entry is not the last entry.'))
      continue
    }
    if (!Array.isArray(items) || items.length !== 1) {
      out.push(error('SD-1', path, 'Status does not hold exactly one element.'))
      continue
    }
    const status = items[0]
    if (!isObject(status) || status['success'] !== true) {
      out.push(error('SD-1', path + '/0/success', 'Success is not true.'))
      continue
    }
    const text = status['error']
    if (typeof text === 'string' && text !== '') {
      out.push({
        rule: 'SD-1',
        severity: 'warning',
        path: path + '/0/error',
        message: `The writer reports: ${text}`,
      })
    }
  }
}

/** SD-2 placement, SD-3 elements and SD-4 counts of the metaData entries. */
function checkMetaData(list: readonly Entry[], out: SpecDiagnostic[]): void {
  const meta = list.filter((entry) => entry.name === 'metaData')
  if (meta.length === 0) {
    out.push(error('SD-2', '', 'The document has no metaData entry.'))
    return
  }
  const second = meta[1]
  if (second !== undefined) {
    for (const { index, name } of list) {
      if (index <= second.index || name === 'status') continue
      out.push(
        error(
          'SD-2',
          token(index) + token(name),
          name === 'metaData'
            ? 'A third metaData entry.'
            : `Aspect ${name} follows the second metaData entry.`,
        ),
      )
    }
  }

  const actual = new Map<string, number>()
  for (const { name, items } of list) {
    if (Array.isArray(items)) {
      actual.set(name, (actual.get(name) ?? 0) + items.length)
    }
  }
  // Post-metadata replaces pre-metadata per aspect (SD-3).
  const stated = new Map<string, { count: number; path: string }>()
  for (const { index, items } of meta.slice(0, 2)) {
    const base = token(index) + '/metaData'
    if (!Array.isArray(items)) {
      out.push(error('SD-3', base, 'metaData is not an array.'))
      continue
    }
    const names = new Set<string>()
    for (let i = 0; i < items.length; i++) {
      const element = items[i]
      const path = base + token(i)
      if (!isObject(element)) {
        out.push(error('SD-3', path, 'A metaData element is not an object.'))
        continue
      }
      const name = element['name']
      if (typeof name !== 'string' || name === '') {
        out.push(error('SD-3', path + '/name', 'The name is not a string.'))
        continue
      }
      if (names.has(name)) {
        out.push(error('SD-3', path + '/name', `Aspect ${name} repeats.`))
      }
      names.add(name)
      if (!('elementCount' in element)) continue
      const count = element['elementCount']
      if (!Number.isSafeInteger(count) || (count as number) < 0) {
        out.push(
          error(
            'SD-3',
            path + '/elementCount',
            'elementCount is not an integer of 0 or more.',
          ),
        )
        continue
      }
      stated.set(name, { count: count as number, path: path + '/elementCount' })
    }
  }
  for (const [name, { count, path }] of stated) {
    const held = actual.get(name) ?? 0
    if (count !== held) {
      out.push(
        error(
          'SD-4',
          path,
          `elementCount ${count} for ${name}; the document holds ${held}.`,
        ),
      )
    }
  }
}

/** The keys a table's elements may use: column names and aliases. */
function declaredKeys(table: unknown, aliases: boolean): Set<string> {
  const keys = new Set<string>()
  if (!isObject(table)) return keys
  for (const name in table) {
    keys.add(name)
    const column = table[name]
    const alias = isObject(column) ? column['a'] : undefined
    if (aliases && typeof alias === 'string') keys.add(alias)
  }
  return keys
}

/** SD-5: attributeDeclarations precedes the aspects that use its columns. */
function checkOrder(list: readonly Entry[], out: SpecDiagnostic[]): void {
  const declared = list.find((entry) => entry.name === 'attributeDeclarations')
  if (declared === undefined || !Array.isArray(declared.items)) return
  const tables = declared.items[0]
  if (!isObject(tables)) return
  for (const { index, name, items } of list) {
    if (index >= declared.index || !Array.isArray(items)) continue
    let uses = false
    if (name === 'networkAttributes') {
      const keys = declaredKeys(tables['networkAttributes'], false)
      uses = items.some(
        (element) =>
          isObject(element) && Object.keys(element).some((k) => keys.has(k)),
      )
    } else if (name === 'nodes' || name === 'edges') {
      const keys = declaredKeys(tables[name], true)
      uses = items.some((element) => {
        const values = isObject(element) ? element['v'] : undefined
        return isObject(values) && Object.keys(values).some((k) => keys.has(k))
      })
    }
    if (uses) {
      out.push(
        error(
          'SD-5',
          token(index) + token(name),
          `Aspect ${name} uses declared columns before attributeDeclarations.`,
        ),
      )
    }
  }
}

/** SD-6: no repeated aspect but metaData, and hasFragments not true. */
function checkFragments(
  doc: readonly unknown[],
  list: readonly Entry[],
  out: SpecDiagnostic[],
): void {
  const descriptor = doc[0]
  if (isObject(descriptor) && descriptor['hasFragments'] === true) {
    out.push(error('SD-6', '/0/hasFragments', 'hasFragments is true.'))
  }
  const seen = new Set<string>()
  for (const { index, name } of list) {
    if (name === 'metaData') continue
    if (seen.has(name)) {
      out.push(
        error('SD-6', token(index) + token(name), `Aspect ${name} repeats.`),
      )
    }
    seen.add(name)
  }
}

/** SD-7: every node has x and y, or none has. */
function checkPositions(list: readonly Entry[], out: SpecDiagnostic[]): void {
  let first: boolean | undefined
  for (const { index, name, items } of list) {
    if (name !== 'nodes' || !Array.isArray(items)) continue
    for (let i = 0; i < items.length; i++) {
      const node = items[i]
      if (!isObject(node)) continue
      const placed = 'x' in node && 'y' in node
      if (first === undefined) first = placed
      else if (placed !== first) {
        out.push(
          error(
            'SD-7',
            token(index) + '/nodes' + token(i),
            placed
              ? 'This node has x and y; earlier nodes do not.'
              : 'This node lacks x or y; earlier nodes have both.',
          ),
        )
        return
      }
    }
  }
}
