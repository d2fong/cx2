// Reads a valid core document into the import model of core.md section 6,
// in a canonical form: two documents with equal models give equal strings
// (EX-5). A test tool for the importer conformance run.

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
const TABLES = ['nodes', 'edges', 'networkAttributes']
// ST-12 switches and the value an absent one resolves to (EX-4).
const SWITCHES = {
  nodeSizeLocked: false,
  arrowColorMatchesEdge: false,
  nodeCustomGraphicsSizeSync: true,
}
// ST-12 view settings: an importer MAY drop them (EX-3), so the model leaves them out.
const VIEW_SETTINGS = new Set([
  'NETWORK_CENTER_X_LOCATION',
  'NETWORK_CENTER_Y_LOCATION',
  'NETWORK_SCALE_FACTOR',
  'tableDisplayConfiguration',
])

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/** JSON text with object keys sorted. Numbers print by value, so `-0` is `0` (FL-9). */
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (isObject(value)) {
    const keys = Object.keys(value).sort()
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

/** Each aspect's elements, by name, in document order. */
function aspects(doc) {
  const out = new Map()
  for (const entry of doc.slice(1)) {
    for (const [name, elements] of Object.entries(entry)) {
      out.set(name, (out.get(name) ?? []).concat(elements))
    }
  }
  return out
}

/** Column name to `{ d, v }`, and key (name or alias) to column name, for one table. */
function table(section, withDefaults) {
  const columns = {}
  const keys = new Map()
  for (const [name, c] of Object.entries(section ?? {})) {
    columns[name] = withDefaults && 'v' in c ? { d: c.d, v: c.v } : { d: c.d }
    keys.set(name, name)
  }
  for (const [name, c] of Object.entries(section ?? {})) {
    if (typeof c.a === 'string') keys.set(c.a, name)
  }
  return { columns, keys }
}

/** The resolved value of every column for one element (EX-4). */
function resolve(t, values) {
  const cells = {}
  for (const [key, value] of Object.entries(values ?? {})) {
    if (value !== null) cells[t.keys.get(key) ?? key] = value
  }
  for (const [name, c] of Object.entries(t.columns)) {
    if (!(name in cells) && 'v' in c) cells[name] = c.v
  }
  return cells
}

/** One mapping with its DISCRETE entries as a set keyed by `v` (EX-5). */
function mapping(m) {
  const definition = { ...m.definition }
  if (m.type === 'DISCRETE' && Array.isArray(definition.map)) {
    definition.map = [...definition.map].sort((a, b) =>
      canonical(a.v) < canonical(b.v) ? -1 : canonical(a.v) > canonical(b.v) ? 1 : 0,
    )
  }
  return { type: m.type, definition }
}

const mappings = (group) =>
  Object.fromEntries(Object.entries(group ?? {}).map(([k, m]) => [k, mapping(m)]))

/** Bypass values per element id, in document order. */
function bypasses(elements) {
  const out = {}
  for (const b of elements ?? []) (out[String(b.id)] ??= []).push(b.v)
  return out
}

/** The model of a valid core document, as a plain object. */
export function readModel(doc) {
  const all = aspects(doc)
  const decl = all.get('attributeDeclarations')?.[0] ?? {}
  const nodeTable = table(decl.nodes, true)
  const edgeTable = table(decl.edges, true)
  const networkTable = table(decl.networkAttributes, false)
  const otherDeclarations = Object.fromEntries(
    Object.entries(decl).filter(([k]) => !TABLES.includes(k)),
  )

  const nodes = {}
  for (const n of all.get('nodes') ?? []) {
    const node = { cells: resolve(nodeTable, n.v) }
    for (const axis of ['x', 'y', 'z']) if (axis in n) node[axis] = n[axis]
    nodes[String(n.id)] = node
  }
  const edges = {}
  for (const e of all.get('edges') ?? []) {
    edges[String(e.id)] = { s: e.s, t: e.t, cells: resolve(edgeTable, e.v) }
  }
  const network = resolve(networkTable, all.get('networkAttributes')?.[0])

  const vp = all.get('visualProperties')?.[0] ?? {}
  const properties = { ...SWITCHES }
  for (const [k, v] of Object.entries(all.get('visualEditorProperties')?.[0]?.properties ?? {})) {
    if (!VIEW_SETTINGS.has(k)) properties[k] = v
  }
  const style = {
    default: vp.default ?? {},
    nodeMapping: mappings(vp.nodeMapping),
    edgeMapping: mappings(vp.edgeMapping),
    nodeBypasses: bypasses(all.get('nodeBypasses')),
    edgeBypasses: bypasses(all.get('edgeBypasses')),
    properties,
  }

  const unknown = {}
  for (const [name, elements] of all) if (!CORE_ASPECTS.has(name)) unknown[name] = elements

  return {
    version: doc[0].CXVersion,
    columns: {
      nodes: nodeTable.columns,
      edges: edgeTable.columns,
      networkAttributes: networkTable.columns,
    },
    otherDeclarations,
    nodes,
    edges,
    network,
    style,
    unknown,
  }
}

/** The model parts of two documents that differ, by top-level part name. */
export function compareModels(a, b) {
  const left = readModel(a)
  const right = readModel(b)
  const parts = []
  for (const part of Object.keys(left)) {
    if (canonical(left[part]) !== canonical(right[part])) parts.push(part)
  }
  return parts
}
