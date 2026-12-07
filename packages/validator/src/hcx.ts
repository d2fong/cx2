// The HCX extension of the spec validator: HCX-1..HCX-8 of
// spec/extensions/hcx.md section 3, "Rules". The rules apply only to a
// document whose network attribute `ndexSchema` is "hierarchy_v0.1" (HCX-1).
// Columns match by declared name; a node's value is its `v` entry, under the
// column's alias when it has one, or else the column default. A `null` entry
// takes the column default (NW-7).

import type { SpecDiagnostic, SpecRuleId } from './rules.ts'

/** `not-hcx`: the document does not declare HCX, so no HCX rule applied. */
export type HcxResult = 'valid' | 'invalid' | 'not-hcx'

type Json = Record<string, unknown>

const SCHEMA = 'hierarchy_v0.1'
const PREFIX = 'HCX::'
const COUNT = 'HCX::modelFileCount'
const UUID = 'HCX::interactionNetworkUUID'
const IS_ROOT = 'HCX::isRoot'
const MEMBERS = 'HCX::members'
const MEMBER_NAMES = 'HCX::memberNames'

/** HCX-6: the allowed types of each HCX node column. */
const NODE_TYPES: Readonly<Record<string, readonly string[]>> = {
  [IS_ROOT]: ['boolean'],
  [MEMBERS]: ['list_of_integer', 'list_of_long'],
  [MEMBER_NAMES]: ['list_of_string'],
  [UUID]: ['string'],
}

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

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

/** The first array of aspect `name`, with its entry index. */
function firstAspect(
  doc: readonly unknown[],
  name: string,
): { readonly index: number; readonly items: readonly unknown[] } | undefined {
  for (let index = 1; index < doc.length; index++) {
    const entry = doc[index]
    if (!isObject(entry)) continue
    const items = entry[name]
    if (Array.isArray(items)) return { index, items }
  }
  return undefined
}

/** A node column: the key its values use in `v`, and its default. */
interface NodeColumn {
  readonly type: unknown
  readonly key: string
  readonly fallback: unknown
}

function nodeColumn(table: Json, name: string): NodeColumn | undefined {
  const column = table[name]
  if (!isObject(column)) return undefined
  const alias = column['a']
  return {
    type: column['d'],
    key: typeof alias === 'string' ? alias : name,
    fallback: column['v'],
  }
}

/**
 * The node's value of `column`: its `v` entry, else the default. A `null`
 * entry is no value and takes the default too (NW-7).
 */
function valueOf(node: Json, column: NodeColumn): unknown {
  const values = node['v']
  const value =
    isObject(values) && Object.hasOwn(values, column.key)
      ? values[column.key]
      : undefined
  return value === undefined || value === null ? column.fallback : value
}

/**
 * Runs HCX-1..HCX-8 over a parsed document and appends their diagnostics.
 * A non-HCX document gets only the HCX-1 note on stray `HCX::` columns.
 */
export function checkHcx(
  doc: readonly unknown[],
  out: SpecDiagnostic[],
): HcxResult {
  const declared = firstAspect(doc, 'attributeDeclarations')
  const declarations = isObject(declared?.items[0]) ? declared.items[0] : {}
  const declaredAt =
    declared === undefined
      ? ''
      : token(declared.index) + '/attributeDeclarations/0'
  const network = firstAspect(doc, 'networkAttributes')
  const attributes = isObject(network?.items[0]) ? network.items[0] : {}
  const attributesAt =
    network === undefined ? '' : token(network.index) + '/networkAttributes/0'

  if (attributes['ndexSchema'] !== SCHEMA) {
    strayNote(declarations, declaredAt, out)
    return 'not-hcx'
  }

  const start = out.length
  const networkTable = isObject(declarations['networkAttributes'])
    ? declarations['networkAttributes']
    : {}
  const typeOf = (name: string): unknown => {
    const column = networkTable[name]
    return isObject(column) ? column['d'] : undefined
  }

  // HCX-2
  const countType = typeOf(COUNT)
  const count = attributes[COUNT]
  if (!(COUNT in attributes)) {
    out.push(error('HCX-2', attributesAt, `${COUNT} is missing.`))
  } else if (countType !== 'integer' && countType !== 'long') {
    out.push(
      error(
        'HCX-2',
        declaredAt + '/networkAttributes' + token(COUNT) + '/d',
        `${COUNT} is declared ${String(countType)}, not integer or long.`,
      ),
    )
  } else if (!Number.isInteger(count) || (count as number) < 2) {
    out.push(
      error(
        'HCX-2',
        attributesAt + token(COUNT),
        `${COUNT} is ${JSON.stringify(count)}, not an integer of 2 or more.`,
      ),
    )
  }

  // HCX-3
  if (!(UUID in attributes)) {
    out.push(error('HCX-3', attributesAt, `${UUID} is missing.`))
  } else if (typeOf(UUID) !== 'string') {
    out.push(
      error(
        'HCX-3',
        declaredAt + '/networkAttributes' + token(UUID) + '/d',
        `${UUID} is not declared string.`,
      ),
    )
  }

  const nodeTable = isObject(declarations['nodes']) ? declarations['nodes'] : {}
  const nodeTableAt = declaredAt + '/nodes'

  // HCX-6
  for (const name in NODE_TYPES) {
    const column = nodeColumn(nodeTable, name)
    const allowed = NODE_TYPES[name] ?? []
    if (column === undefined || allowed.includes(column.type as string)) {
      continue
    }
    out.push(
      error(
        'HCX-6',
        nodeTableAt + token(name) + '/d',
        `${name} is declared ${String(column.type)}, not ${allowed.join(' or ')}.`,
      ),
    )
  }

  // HCX-7: the declared member columns.
  const memberColumns: [string, NodeColumn][] = []
  for (const name of [MEMBERS, MEMBER_NAMES]) {
    const column = nodeColumn(nodeTable, name)
    if (column !== undefined) memberColumns.push([name, column])
  }
  if (memberColumns.length === 0) {
    out.push(
      error(
        'HCX-7',
        nodeTableAt,
        `The node declarations have neither ${MEMBERS} nor ${MEMBER_NAMES}.`,
      ),
    )
  }

  checkNodes(doc, nodeTable, memberColumns, out)
  return out.slice(start).some((d) => d.severity === 'error')
    ? 'invalid'
    : 'valid'
}

/** HCX-4, HCX-5, HCX-7 values and HCX-8, node by node. */
function checkNodes(
  doc: readonly unknown[],
  nodeTable: Json,
  memberColumns: readonly [string, NodeColumn][],
  out: SpecDiagnostic[],
): void {
  const nodes = firstAspect(doc, 'nodes')
  const nodesAt = nodes === undefined ? '' : token(nodes.index) + '/nodes'
  const list = nodes?.items ?? []

  const hasParent = new Set<unknown>()
  const edges = firstAspect(doc, 'edges')
  for (const edge of edges?.items ?? []) {
    if (isObject(edge)) hasParent.add(edge['t'])
  }

  // HCX-4: exactly one node without an incoming edge.
  const roots: number[] = []
  for (let i = 0; i < list.length; i++) {
    const node = list[i]
    if (isObject(node) && !hasParent.has(node['id'])) roots.push(i)
  }
  if (roots.length !== 1) {
    out.push(
      error(
        'HCX-4',
        nodesAt,
        `${roots.length} nodes have no incoming edge; the root must be one.`,
      ),
    )
  }
  const root = roots.length === 1 ? roots[0] : undefined
  const isRoot = nodeColumn(nodeTable, IS_ROOT)

  for (let i = 0; i < list.length; i++) {
    const node = list[i]
    if (!isObject(node)) continue
    const at = nodesAt + token(i)

    // HCX-5
    if (isRoot !== undefined) {
      const flag = valueOf(node, isRoot)
      const flagAt = at + '/v' + token(isRoot.key)
      if (flag !== undefined && flag !== null && typeof flag !== 'boolean') {
        out.push(error('HCX-5', flagAt, `${IS_ROOT} is not a boolean.`))
      } else if (flag === true && !roots.includes(i)) {
        out.push(error('HCX-5', flagAt, `${IS_ROOT} is true on a child node.`))
      } else if (flag === false && i === root) {
        out.push(error('HCX-5', flagAt, `${IS_ROOT} is false on the root.`))
      }
    }

    for (const [name, column] of memberColumns) {
      const members = valueOf(node, column)
      // HCX-7
      if (members === undefined || members === null) {
        out.push(error('HCX-7', at, `The node has no ${name} value.`))
        continue
      }
      // HCX-8
      if (!Array.isArray(members)) continue
      const seen = new Set<unknown>()
      for (const member of members) {
        if (seen.has(member)) {
          out.push(
            error(
              'HCX-8',
              at + '/v' + token(column.key),
              `${name} repeats ${JSON.stringify(member)}.`,
            ),
          )
          break
        }
        seen.add(member)
      }
    }
  }
}

/** HCX-1 advice: an informational note on `HCX::` columns of a non-HCX doc. */
function strayNote(
  declarations: Json,
  declaredAt: string,
  out: SpecDiagnostic[],
): void {
  for (const table of ['networkAttributes', 'nodes', 'edges'] as const) {
    const columns = declarations[table]
    if (!isObject(columns)) continue
    for (const name in columns) {
      if (!name.startsWith(PREFIX)) continue
      out.push({
        rule: 'HCX-1',
        severity: 'info',
        path: declaredAt + token(table) + token(name),
        message: `${name} has no effect: ndexSchema is not "${SCHEMA}".`,
      })
    }
  }
}
