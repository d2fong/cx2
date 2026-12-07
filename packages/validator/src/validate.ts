// The spec validator: checks a CX2 document against the core spec,
// spec/core.md. Three stages:
//
// 1. readSpec (read.ts): FL-8, FL-1, FL-10 and FL-6 repeated keys, from the
//    bytes.
// 2. coreSchemaErrors (schema.gen.ts): core.schema.json. Each error carries
//    the rule its subschema names (core.md section 4, "Schema rule
//    annotations"); schemaRule turns ST-1 into ST-2 by name prefix.
// 3. The rules core.md "What the schema does not check" lists: NW-1..4,
//    NW-6 for element values, NW-9, NW-10, ST-7, ST-8, ST-10 and FL-3.
//    One pass per aspect over the arrays. The checks guard every shape, so
//    they run on a document the schema rejects.
//
// The streamable profile adds SD-1..SD-7 of spec/streamable.md
// (streamable.ts). It runs
// the core checks without the second metaData aspect, which SD-2 allows.
// Other aspects in that entry, and FL-2 on the entry, are still checked.
//
// Every profile then runs HCX-1..HCX-8 of spec/extensions/hcx.md (hcx.ts)
// and reports the result in `hcx`, apart from `valid`. It then runs
// CG-1..CG-5 of spec/extensions/custom-graphics.md (custom-graphics.ts) and
// reports the result in `customGraphics`, also apart from `valid`.

import {
  checkCustomGraphics,
  type CustomGraphicsResult,
} from './custom-graphics.ts'
import { checkHcx, type HcxResult } from './hcx.ts'
import { readSpec } from './read.ts'
import type { SpecDiagnostic, SpecRuleId } from './rules.ts'
import { coreSchemaErrors, type SchemaError } from './schema.gen.ts'
import { checkStreamable, secondMetaData } from './streamable.ts'

export interface SpecValidateOptions {
  /** `streamable`: core plus SD-1..SD-7 of streamable.md. */
  readonly profile: 'core' | 'streamable'
}

export interface SpecValidation {
  /** No core (or streamable) diagnostic has severity `error`. */
  readonly valid: boolean
  /**
   * HCX-1..HCX-8 of extensions/hcx.md. `not-hcx`: `ndexSchema` is not
   * "hierarchy_v0.1", so no HCX rule applied. HCX errors do not change
   * `valid`.
   */
  readonly hcx: HcxResult
  /**
   * CG-1..CG-5 of extensions/custom-graphics.md. `none`: the document holds
   * no NODE_CUSTOMGRAPHICS_<i> object value. CG errors do not change `valid`.
   */
  readonly customGraphics: CustomGraphicsResult
  readonly diagnostics: SpecDiagnostic[]
}

/**
 * Called during the rule checks of a document whose root is an array, on
 * every node and edge, objects or not. Rows count across fragments in
 * source order, as importCx2 numbers them. Always in this order:
 * `startNodes`, `node` per node, `startEdges`, `edge` per edge.
 */
export interface ElementVisitor {
  startNodes(count: number): void
  node(row: number, element: unknown): void
  /** `clean`: no error found yet, before the edge checks. */
  startEdges(count: number, clean: boolean): void
  edge(row: number, element: unknown): void
}

type Json = Record<string, unknown>

const COLUMN_TYPES = new Set([
  'string',
  'integer',
  'long',
  'double',
  'boolean',
  'list_of_string',
  'list_of_integer',
  'list_of_long',
  'list_of_double',
  'list_of_boolean',
])

const INT_MIN = -2147483648
const INT_MAX = 2147483647

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function error(
  rule: SpecRuleId,
  path: string,
  message: string,
): SpecDiagnostic {
  return { rule, severity: 'error', path, message }
}

/** One JSON Pointer token (RFC 6901). */
function token(key: string | number): string {
  return '/' + String(key).replaceAll('~', '~0').replaceAll('/', '~1')
}

/**
 * Validates CX2 bytes or an already parsed value against the core spec.
 * Bytes go through readSpec first; a parsed value skips FL-8 and the
 * repeated-key half of FL-6, which need the text.
 *
 * `visitor` sees each node and edge as the NW-1..NW-3 checks reach it.
 * importSpec builds the NetworkDoc rows from it.
 */
export function validateSpec(
  input: Uint8Array | unknown,
  options: SpecValidateOptions = { profile: 'core' },
  visitor?: ElementVisitor,
): SpecValidation {
  const streamable = options.profile === 'streamable'
  const diagnostics: SpecDiagnostic[] = []
  let value: unknown = input
  if (input instanceof Uint8Array) {
    const read = readSpec(input)
    diagnostics.push(...read.diagnostics)
    if (!('value' in read)) {
      return {
        valid: false,
        hcx: 'not-hcx',
        customGraphics: 'none',
        diagnostics,
      }
    }
    value = read.value
  }
  const skipped =
    streamable && Array.isArray(value) ? secondMetaData(value) : undefined
  // Only the metaData key is left out: FL-2 and the core checks still apply
  // to the entry and to any other aspect it holds.
  const skippedPath =
    skipped === undefined ? undefined : token(skipped) + '/metaData'
  for (const schemaError of coreSchemaErrors(value)) {
    const { path } = schemaError
    if (
      skippedPath !== undefined &&
      (path === skippedPath || path.startsWith(skippedPath + '/'))
    ) {
      continue
    }
    diagnostics.push(
      error(
        schemaRule(schemaError),
        schemaError.path,
        `${schemaError.message} (schema ${schemaError.keyword})`,
      ),
    )
  }
  if (Array.isArray(value)) {
    checkRules(value, diagnostics, skipped, visitor)
    if (streamable) checkStreamable(value, diagnostics)
  }
  // HCX validity is reported apart from core validity (hcx.md section 3).
  const valid = !diagnostics.some((d) => d.severity === 'error')
  const hcx = Array.isArray(value) ? checkHcx(value, diagnostics) : 'not-hcx'
  const customGraphics = Array.isArray(value)
    ? checkCustomGraphics(value, diagnostics)
    : 'none'
  return { valid, hcx, customGraphics, diagnostics }
}

// --- Schema errors to rules -------------------------------------------------

function unescapeToken(text: string): string {
  return text.replaceAll('~1', '/').replaceAll('~0', '~')
}

/** The group of a visual property name, by its prefix. */
function propertyGroup(name: string): 'network' | 'node' | 'edge' | undefined {
  if (name.startsWith('NETWORK_')) return 'network'
  if (name.startsWith('NODE_') || name.startsWith('COMPOUND_NODE_')) {
    return 'node'
  }
  if (name.startsWith('EDGE_')) return 'edge'
  return undefined
}

/**
 * The group whose property names the block at `tokens` holds: a default
 * group, a mapping block or a bypass `v`. Undefined elsewhere.
 */
function blockGroup(tokens: readonly string[]): string | undefined {
  // tokens: entry, aspect, element, then the place inside the element.
  const aspect = tokens[1]
  if (aspect === 'nodeBypasses') return 'node'
  if (aspect === 'edgeBypasses') return 'edge'
  if (aspect !== 'visualProperties') return undefined
  const block = tokens[3]
  if (block === 'nodeMapping') return 'node'
  if (block === 'edgeMapping') return 'edge'
  return block === 'default' && tokens.length === 6 ? tokens[4] : undefined
}

/**
 * The rule a schema error breaks: the rule its subschema names (core.md
 * section 4, "Schema rule annotations"). An ST-1 error on a name with
 * another group's prefix breaks ST-2 instead.
 */
function schemaRule(schemaError: SchemaError): SpecRuleId {
  const rule = schemaError.rule ?? 'FL-6'
  if (rule !== 'ST-1') return rule
  const tokens = schemaError.path.split('/').slice(1).map(unescapeToken)
  const own = propertyGroup(tokens[tokens.length - 1] ?? '')
  const group = blockGroup(tokens)
  return own !== undefined && group !== undefined && own !== group
    ? 'ST-2'
    : 'ST-1'
}

// --- Rules in code ----------------------------------------------------------

/**
 * A declared column type, as a number the value check switches on: a scalar
 * kind, plus LIST for `list_of_`. UNCHECKED marks a type outside
 * COLUMN_TYPES; NW-5 reports it, and its values are not checked.
 */
const UNCHECKED = 0
const STRING = 1
const BOOLEAN = 2
const DOUBLE = 3
const INTEGER = 4
const LONG = 5
const LIST = 8

const SCALAR_KINDS: ReadonlyMap<string, number> = new Map([
  ['string', STRING],
  ['boolean', BOOLEAN],
  ['double', DOUBLE],
  ['integer', INTEGER],
  ['long', LONG],
])

function kindOf(type: string): number {
  if (!COLUMN_TYPES.has(type)) return UNCHECKED
  if (type.startsWith('list_of_')) {
    return LIST | (SCALAR_KINDS.get(type.slice(8)) ?? UNCHECKED)
  }
  return SCALAR_KINDS.get(type) ?? UNCHECKED
}

interface Column {
  readonly type: string
  readonly kind: number
}

interface Columns {
  /** The key an element's `v` uses (alias or name) to the column. */
  readonly byKey: Map<string, Column>
  /** Names of columns that declare an alias other than their own name. */
  readonly aliased: Set<string>
}

/** Every aspect array by name, with its index in the document. */
interface Aspect {
  readonly index: number
  readonly items: readonly unknown[]
}

/** `skipped`: the index of an entry whose `metaData` key the checks leave out. */
function rowCount(list: readonly Aspect[]): number {
  let count = 0
  for (const { items } of list) count += items.length
  return count
}

function checkRules(
  doc: readonly unknown[],
  out: SpecDiagnostic[],
  skipped: number | undefined,
  visitor: ElementVisitor | undefined,
): void {
  const aspects = new Map<string, Aspect[]>()
  for (let index = 1; index < doc.length; index++) {
    const entry = doc[index]
    if (!isObject(entry)) continue
    for (const name in entry) {
      if (index === skipped && name === 'metaData') continue
      const items = entry[name]
      const list = aspects.get(name)
      if (list !== undefined) {
        out.push(
          error(
            'FL-3',
            token(index) + token(name),
            `Aspect ${name} appears again; first at /${list[0]?.index}.`,
          ),
        )
      }
      if (!Array.isArray(items)) continue
      const aspect = { index, items }
      if (list === undefined) aspects.set(name, [aspect])
      else list.push(aspect)
    }
  }
  const of = (name: string): readonly Aspect[] => aspects.get(name) ?? []

  let declarations: Json = {}
  const declared = of('attributeDeclarations')[0]
  if (declared !== undefined && isObject(declared.items[0])) {
    declarations = declared.items[0]
    checkAliases(declarations, declared.index, out)
  }
  const nodeColumns = columns(declarations['nodes'])
  const edgeColumns = columns(declarations['edges'])
  const networkColumns = columns(declarations['networkAttributes'], false)

  for (const { index, items } of of('networkAttributes')) {
    for (let i = 0; i < items.length; i++) {
      const attributes = items[i]
      if (isObject(attributes)) {
        checkValues(
          attributes,
          networkColumns,
          token(index) + '/networkAttributes/',
          i,
          '',
          out,
        )
      }
    }
  }

  const nodeIds = new Set<number>()
  let nodeRow = 0
  visitor?.startNodes(rowCount(of('nodes')))
  for (const { index, items } of of('nodes')) {
    const base = token(index) + '/nodes/'
    for (let i = 0; i < items.length; i++) {
      const node = items[i]
      visitor?.node(nodeRow++, node)
      if (!isObject(node)) continue
      const id = node['id']
      if (typeof id === 'number') {
        if (nodeIds.has(id)) {
          out.push(error('NW-1', base + i + '/id', `Node id ${id} repeats.`))
        }
        nodeIds.add(id)
      }
      const values = node['v']
      if (isObject(values)) {
        checkValues(values, nodeColumns, base, i, '/v', out)
      }
    }
  }

  const edgeIds = new Set<number>()
  let edgeRow = 0
  visitor?.startEdges(
    rowCount(of('edges')),
    !out.some((d) => d.severity === 'error'),
  )
  for (const { index, items } of of('edges')) {
    const base = token(index) + '/edges/'
    for (let i = 0; i < items.length; i++) {
      const edge = items[i]
      visitor?.edge(edgeRow++, edge)
      if (!isObject(edge)) continue
      const id = edge['id']
      if (typeof id === 'number') {
        if (edgeIds.has(id)) {
          out.push(error('NW-2', base + i + '/id', `Edge id ${id} repeats.`))
        }
        edgeIds.add(id)
      }
      for (const end of ['s', 't'] as const) {
        const node = edge[end]
        if (typeof node === 'number' && !nodeIds.has(node)) {
          out.push(
            error('NW-3', base + i + '/' + end, `No node has id ${node}.`),
          )
        }
      }
      const values = edge['v']
      if (isObject(values)) {
        checkValues(values, edgeColumns, base, i, '/v', out)
      }
    }
  }

  checkBypasses(of('nodeBypasses'), 'nodeBypasses', nodeIds, 'node', out)
  checkBypasses(of('edgeBypasses'), 'edgeBypasses', edgeIds, 'edge', out)

  for (const { index, items } of of('visualProperties')) {
    for (let i = 0; i < items.length; i++) {
      const element = items[i]
      if (!isObject(element)) continue
      const base = token(index) + '/visualProperties' + token(i)
      for (const block of ['nodeMapping', 'edgeMapping'] as const) {
        const mappings = element[block]
        if (!isObject(mappings)) continue
        for (const name in mappings) {
          checkMapping(mappings[name], base + '/' + block + token(name), out)
        }
      }
    }
  }
}

/** The columns of one declaration table. */
function columns(table: unknown, aliases = true): Columns {
  const byKey = new Map<string, Column>()
  const aliased = new Set<string>()
  if (!isObject(table)) return { byKey, aliased }
  for (const name in table) {
    const column = table[name]
    if (!isObject(column)) continue
    const type = column['d']
    if (typeof type !== 'string') continue
    const entry = { type, kind: kindOf(type) }
    const alias = column['a']
    if (aliases && typeof alias === 'string' && alias !== name) {
      aliased.add(name)
      byKey.set(alias, entry)
    } else {
      byKey.set(name, entry)
    }
  }
  return { byKey, aliased }
}

/** NW-9: within a table, each name and alias resolves to one column. */
function checkAliases(
  declarations: Json,
  index: number,
  out: SpecDiagnostic[],
): void {
  for (const table of ['nodes', 'edges'] as const) {
    const columnsOf = declarations[table]
    if (!isObject(columnsOf)) continue
    const owner = new Map<string, string>()
    for (const name in columnsOf) owner.set(name, name)
    for (const name in columnsOf) {
      const column = columnsOf[name]
      const alias = isObject(column) ? column['a'] : undefined
      if (typeof alias !== 'string' || alias === name) continue
      const other = owner.get(alias)
      if (other !== undefined) {
        out.push(
          error(
            'NW-9',
            token(index) +
              '/attributeDeclarations/0/' +
              table +
              token(name) +
              '/a',
            `Alias ${alias} of column ${name} also names column ${other}.`,
          ),
        )
      } else {
        owner.set(alias, name)
      }
    }
  }
}

/**
 * NW-4, NW-6, NW-7 and NW-10 over one `v` object or network element. Its
 * path is `base + row + suffix`, built only for a diagnostic.
 */
function checkValues(
  values: Json,
  table: Columns,
  base: string,
  row: number,
  suffix: string,
  out: SpecDiagnostic[],
): void {
  for (const key in values) {
    const column = table.byKey.get(key)
    if (column === undefined) {
      const path = base + row + suffix + token(key)
      out.push(
        table.aliased.has(key)
          ? error('NW-10', path, `Column ${key} has an alias; use it.`)
          : error('NW-4', path, `Column ${key} is not declared.`),
      )
      continue
    }
    const value = values[key]
    if (value === null || column.kind === UNCHECKED) continue
    const problem = mismatch(column.kind, value)
    if (problem !== undefined) {
      out.push(
        error(
          problem,
          base + row + suffix + token(key),
          `The value is not ${column.type}.`,
        ),
      )
    }
  }
}

/** NW-6, or NW-7 for null in a list, when `value` does not match `kind`. */
function mismatch(kind: number, value: unknown): SpecRuleId | undefined {
  if ((kind & LIST) === 0) {
    return matchesScalar(kind, value) ? undefined : 'NW-6'
  }
  if (!Array.isArray(value)) return 'NW-6'
  const scalar = kind & ~LIST
  for (const item of value) {
    if (item === null) return 'NW-7'
    if (!matchesScalar(scalar, item)) return 'NW-6'
  }
  return undefined
}

function matchesScalar(kind: number, value: unknown): boolean {
  switch (kind) {
    case STRING:
      return typeof value === 'string'
    case BOOLEAN:
      return typeof value === 'boolean'
    case DOUBLE:
      return typeof value === 'number'
    case INTEGER:
      return (
        Number.isInteger(value) &&
        (value as number) >= INT_MIN &&
        (value as number) <= INT_MAX
      )
    case LONG:
      return Number.isSafeInteger(value)
    default:
      return false
  }
}

/** ST-10: each bypass names an existing element. */
function checkBypasses(
  list: readonly Aspect[],
  name: string,
  ids: ReadonlySet<number>,
  kind: string,
  out: SpecDiagnostic[],
): void {
  for (const { index, items } of list) {
    for (let i = 0; i < items.length; i++) {
      const bypass = items[i]
      if (!isObject(bypass)) continue
      const id = bypass['id']
      if (typeof id === 'number' && !ids.has(id)) {
        out.push(
          error(
            'ST-10',
            token(index) + '/' + name + token(i) + '/id',
            `No ${kind} has id ${id}.`,
          ),
        )
      }
    }
  }
}

/** ST-7 for a discrete mapping, ST-8 for a continuous one. */
function checkMapping(
  mapping: unknown,
  path: string,
  out: SpecDiagnostic[],
): void {
  if (!isObject(mapping)) return
  const definition = mapping['definition']
  if (!isObject(definition)) return
  const map = definition['map']
  if (!Array.isArray(map)) return
  const mapPath = path + '/definition/map'
  if (mapping['type'] === 'DISCRETE') checkDiscrete(map, mapPath, out)
  if (mapping['type'] === 'CONTINUOUS') checkContinuous(map, mapPath, out)
}

function checkDiscrete(
  map: readonly unknown[],
  path: string,
  out: SpecDiagnostic[],
): void {
  const seen = new Set<string>()
  for (let i = 0; i < map.length; i++) {
    const entry = map[i]
    if (!isObject(entry) || !('v' in entry)) continue
    const v = entry['v']
    const key = typeof v + ':' + String(v)
    if (seen.has(key)) {
      out.push(
        error(
          'ST-7',
          path + token(i) + '/v',
          `Column value ${JSON.stringify(v)} repeats.`,
        ),
      )
    }
    seen.add(key)
  }
}

function checkContinuous(
  map: readonly unknown[],
  path: string,
  out: SpecDiagnostic[],
): void {
  const last = map.length - 1
  for (let i = 0; i <= last; i++) {
    const range = map[i]
    if (!isObject(range)) continue
    const rangeAt = path + token(i)
    const min = range['min']
    const max = range['max']
    if (i === 0 && 'min' in range) {
      out.push(error('ST-8', rangeAt + '/min', 'The first range has a min.'))
    }
    if (i === last && 'max' in range) {
      out.push(error('ST-8', rangeAt + '/max', 'The last range has a max.'))
    }
    if (i > 0 && i < last && (!('min' in range) || !('max' in range))) {
      out.push(error('ST-8', rangeAt, 'A middle range lacks min or max.'))
    }
    if (typeof min === 'number' && typeof max === 'number' && min > max) {
      out.push(
        error('ST-8', rangeAt, `The range has min ${min} above max ${max}.`),
      )
    }
    if (i === last) continue
    const next = map[i + 1]
    if (!isObject(next) || typeof max !== 'number') continue
    const nextMin = next['min']
    if (typeof nextMin !== 'number') continue
    const nextAt = path + token(i + 1)
    if (nextMin !== max) {
      out.push(
        error(
          'ST-8',
          nextAt + '/min',
          `The range starts at ${nextMin}, not at the previous max ${max}.`,
        ),
      )
      continue
    }
    const upper = range['includeMax'] === true
    const lower = next['includeMin'] === true
    if (!upper && !lower) {
      out.push(
        error(
          'ST-8',
          nextAt + '/min',
          `Neither range includes the bound ${max}.`,
        ),
      )
    } else if (
      upper &&
      lower &&
      !sameValue(range['maxVPValue'], next['minVPValue'])
    ) {
      out.push(
        error(
          'ST-8',
          nextAt + '/minVPValue',
          `Both ranges include the bound ${max} with different values.`,
        ),
      )
    }
  }
}

/** Deep equality of two JSON values. */
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a)) {
    return (
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, i) => sameValue(item, b[i]))
    )
  }
  if (!isObject(a) || !isObject(b)) return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => key in b && sameValue(a[key], b[key]))
  )
}
