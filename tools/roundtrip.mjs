// A reference importer and exporter for the importer conformance run
// (core.md EX-2 to EX-5). It reads a valid document into memory and writes
// it back: full column names instead of aliases, no `null` cells, no
// `metaData` or `status`, core aspects first. A test tool, not a reference
// implementation.

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const STYLE_ASPECTS = ['visualProperties', 'nodeBypasses', 'edgeBypasses', 'visualEditorProperties']
const DROPPED = new Set(['metaData', 'status'])

/** Key (name or alias) to full column name, for one declaration section. */
function names(section) {
  const keys = new Map()
  for (const name of Object.keys(section ?? {})) keys.set(name, name)
  for (const [name, c] of Object.entries(section ?? {})) if (typeof c.a === 'string') keys.set(c.a, name)
  return keys
}

/** A `v` object under full column names, without `null` cells. */
function cells(keys, values) {
  const out = {}
  for (const [key, value] of Object.entries(values ?? {})) {
    if (value !== null) out[keys.get(key) ?? key] = value
  }
  return out
}

/** Declarations without aliases; defaults kept as column defaults (EX-4). */
function declarations(section) {
  return Object.fromEntries(
    Object.entries(section).map(([name, c]) => [name, 'v' in c ? { d: c.d, v: c.v } : { d: c.d }]),
  )
}

/** Imports a valid core document and exports it again. */
export function roundTrip(doc) {
  const all = new Map()
  for (const entry of doc.slice(1)) {
    for (const [name, elements] of Object.entries(entry)) all.set(name, elements)
  }
  const decl = all.get('attributeDeclarations')?.[0]
  const nodeKeys = names(decl?.nodes)
  const edgeKeys = names(decl?.edges)
  const networkKeys = names(decl?.networkAttributes)

  const out = [{ CXVersion: doc[0].CXVersion }]
  if (decl !== undefined) {
    const element = {}
    for (const [k, section] of Object.entries(decl)) {
      element[k] = ['nodes', 'edges', 'networkAttributes'].includes(k) && isObject(section) ? declarations(section) : section
    }
    out.push({ attributeDeclarations: [element] })
  }
  const network = all.get('networkAttributes')?.[0]
  if (network !== undefined) out.push({ networkAttributes: [cells(networkKeys, network)] })
  if (all.has('nodes')) {
    out.push({
      nodes: all.get('nodes').map((n) => {
        const node = { id: n.id }
        for (const axis of ['x', 'y', 'z']) if (axis in n) node[axis] = n[axis]
        const v = cells(nodeKeys, n.v)
        if (Object.keys(v).length > 0) node.v = v
        return node
      }),
    })
  }
  if (all.has('edges')) {
    out.push({
      edges: all.get('edges').map((e) => {
        const edge = { id: e.id, s: e.s, t: e.t }
        const v = cells(edgeKeys, e.v)
        if (Object.keys(v).length > 0) edge.v = v
        return edge
      }),
    })
  }
  for (const name of STYLE_ASPECTS) if (all.has(name)) out.push({ [name]: all.get(name) })
  for (const [name, elements] of all) {
    const handled = ['attributeDeclarations', 'networkAttributes', 'nodes', 'edges', ...STYLE_ASPECTS]
    if (!handled.includes(name) && !DROPPED.has(name)) out.push({ [name]: elements })
  }
  return out
}
