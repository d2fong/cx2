// The spec validator (T198): checks a CX2 document against the public core
// spec vendored in test/conformance/spec/core.md. Three stages:
//
// 1. readSpec (read.ts): FL-8, FL-1, FL-10 and FL-6 repeated keys, from the
//    bytes.
// 2. coreSchemaErrors (schema.gen.ts): core.schema.json. Each error gets the
//    rule its place in the document names (schemaRule).
// 3. The rules core.md "What the schema does not check" lists: NW-1..4,
//    NW-6 for element values, NW-9, NW-10, ST-7, ST-8, ST-10 and FL-3.
//    One pass per aspect over the arrays. The checks guard every shape, so
//    they run on a document the schema rejects.
//
// The streamable profile (T199) adds SD-1..SD-7 (streamable.ts). It runs
// the core checks without the second metaData aspect, which SD-2 allows.
// Other aspects in that entry, and FL-2 on the entry, are still checked.
//
// Every profile then runs HCX-1..HCX-8 (hcx.ts, T200) and reports the result
// in `hcx`, apart from `valid`. It then runs CG-1..CG-5 (custom-graphics.ts,
// T201) and reports the result in `customGraphics`, also apart from `valid`.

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

const MAPPING_TYPES = new Set(['PASSTHROUGH', 'DISCRETE', 'CONTINUOUS'])

const CORE_ASPECTS = new Set([
  'attributeDeclarations',
  'networkAttributes',
  'nodes',
  'edges',
  'visualProperties',
  'nodeBypasses',
  'edgeBypasses',
  'visualEditorProperties',
  'metaData',
  'status',
])

/** NW-14: the reserved column names of each declaration table. */
const RESERVED: Readonly<Record<string, ReadonlySet<string>>> = {
  networkAttributes: new Set(['name', 'description', 'version', 'shared name']),
  nodes: new Set(['name', 'shared name', 'selected']),
  edges: new Set([
    'name',
    'shared name',
    'selected',
    'interaction',
    'shared interaction',
  ]),
}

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
        schemaRule(schemaError, value),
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

/** The value at `tokens` under `root`, or undefined. */
function at(root: unknown, tokens: readonly string[]): unknown {
  let node = root
  for (const key of tokens) {
    if (Array.isArray(node)) node = node[Number(key)]
    else if (isObject(node)) node = node[key]
    else return undefined
  }
  return node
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
 * ST-2 when `name` belongs to another group than `group`, ST-1 when it names
 * no group at all. The prefix decides; an unknown name with a group prefix
 * is ST-1 only when its group matches.
 */
function propertyNameRule(name: string, group: string): SpecRuleId {
  if (name === '') return 'FL-6'
  const own = propertyGroup(name)
  return own !== undefined && own !== group ? 'ST-2' : 'ST-1'
}

/**
 * The rule a schema error breaks, from the error's place in the document.
 * Places with no more specific rule fall back to FL-6 (schema compliance).
 */
function schemaRule(schemaError: SchemaError, root: unknown): SpecRuleId {
  if (schemaError.rule !== undefined) return schemaError.rule
  const { keyword } = schemaError
  const tokens = schemaError.path.split('/').slice(1).map(unescapeToken)
  if (tokens.length === 0) return 'FL-1'
  if (tokens[0] === '0')
    return keyword === 'additionalProperties' && tokens.length === 2
      ? 'FL-5'
      : 'FL-1'
  if (tokens.length === 1) return 'FL-2'
  const aspect = tokens[1] ?? ''
  if (!CORE_ASPECTS.has(aspect)) return tokens.length === 2 ? 'FL-2' : 'UA-1'
  if (tokens.length === 2) {
    return keyword === 'minItems' || keyword === 'maxItems' ? 'FL-4' : 'FL-2'
  }
  const rest = tokens.slice(3)
  const here = at(root, tokens)
  switch (aspect) {
    case 'attributeDeclarations':
      return declarationRule(rest, keyword, here)
    case 'networkAttributes':
      return here === null ? 'NW-7' : 'FL-6'
    case 'nodes':
    case 'edges':
      return elementRule(rest, keyword, here)
    case 'visualProperties':
      // tokens 0..4: entry, aspect, element, block, property name.
      return styleRule(rest, keyword, here, at(root, tokens.slice(0, 5)))
    case 'nodeBypasses':
    case 'edgeBypasses':
      return bypassRule(aspect, rest, keyword)
    case 'visualEditorProperties':
      return keyword === 'additionalProperties' && rest.length <= 1
        ? 'FL-5'
        : 'ST-12'
    case 'status':
      return 'FL-7'
    default:
      return 'FL-6'
  }
}

/** `rest` starts inside the attributeDeclarations element. */
function declarationRule(
  rest: readonly string[],
  keyword: string,
  here: unknown,
): SpecRuleId {
  const [table, column, field] = rest
  if (rest.length === 0) return 'FL-6'
  if (rest.length === 2 && here === null) return 'NW-7'
  if (table === 'networkAttributes' && (field === 'a' || field === 'v')) {
    return 'NW-12'
  }
  if (rest.length === 3 && keyword === 'additionalProperties') {
    return table === 'networkAttributes' ? 'NW-12' : 'FL-5'
  }
  if (field === 'd') {
    // A valid type fails only against a reserved name (NW-14) or against
    // the declared default (NW-11).
    if (typeof here !== 'string' || !COLUMN_TYPES.has(here)) return 'NW-5'
    return RESERVED[table ?? '']?.has(column ?? '') === true ? 'NW-14' : 'NW-11'
  }
  if (field === 'v') {
    return here === null || rest.length > 3 ? 'NW-7' : 'NW-11'
  }
  return 'FL-6'
}

/** `rest` starts inside the node or edge. */
function elementRule(
  rest: readonly string[],
  keyword: string,
  here: unknown,
): SpecRuleId {
  if (rest.length === 1 && keyword === 'additionalProperties') return 'FL-5'
  if (rest[0] === 'v' && rest.length > 1) {
    return rest.length > 2 && here === null ? 'NW-7' : 'NW-6'
  }
  return 'FL-6'
}

/** `rest` starts inside the visualProperties element. */
function styleRule(
  rest: readonly string[],
  keyword: string,
  here: unknown,
  mapping: unknown,
): SpecRuleId {
  const [block, group, name, field] = rest
  const mappingType = isObject(mapping) ? mapping['type'] : undefined
  if (rest.length === 1 && keyword === 'additionalProperties') return 'FL-5'
  if (block === 'default') {
    // A key of `default` other than network, node and edge names no group.
    if (rest.length === 2) return 'ST-1'
    if (rest.length === 3 && keyword === 'additionalProperties') {
      return propertyNameRule(name ?? '', group ?? '')
    }
    return rest.length > 3 && keyword === 'additionalProperties'
      ? 'FL-5'
      : 'ST-3'
  }
  if (block === 'nodeMapping' || block === 'edgeMapping') {
    const mapped = block === 'nodeMapping' ? 'node' : 'edge'
    // rest: block, name, field...; `group` holds the property name here.
    if (rest.length === 2 && keyword === 'additionalProperties') {
      return propertyNameRule(group ?? '', mapped)
    }
    if (name === 'type') {
      return typeof here === 'string' && MAPPING_TYPES.has(here)
        ? 'ST-5'
        : 'ST-4'
    }
    if (name === 'definition' && field === 'map') {
      if (rest.length === 4 && keyword !== 'type') {
        // The map itself: present on a passthrough, or too short.
        if (mappingType === 'PASSTHROUGH') return 'ST-6'
        return mappingType === 'DISCRETE' ? 'ST-7' : 'ST-8'
      }
      const last = rest[rest.length - 1]
      if (last === 'vp') return 'ST-3'
      if (last === 'minVPValue' || last === 'maxVPValue') return 'ST-3'
    }
    if (rest.length > 2 && keyword === 'additionalProperties') return 'FL-5'
    return 'FL-6'
  }
  return 'FL-6'
}

/** `rest` starts inside the bypass. */
function bypassRule(
  aspect: string,
  rest: readonly string[],
  keyword: string,
): SpecRuleId {
  const group = aspect === 'nodeBypasses' ? 'node' : 'edge'
  if (rest.length === 1 && keyword === 'additionalProperties') return 'FL-5'
  if (rest[0] !== 'v' || rest.length < 2) return 'FL-6'
  if (rest.length === 2 && keyword === 'additionalProperties') {
    return propertyNameRule(rest[1] ?? '', group)
  }
  return rest.length > 2 && keyword === 'additionalProperties' ? 'FL-5' : 'ST-3'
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
 * path is `base + row + suffix`, built only for a diagnostic (T206).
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
