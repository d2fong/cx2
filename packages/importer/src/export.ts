// exportCx2: writes the import model as a CX2 document (EX-1). Full column
// names, no aliases, no `null` cells, defaults as column defaults. Aspects
// in streamable order: descriptor, metaData with element counts, the core
// aspects, unknown aspects, then status (EX-1 exporter advice).

import { put } from './import.ts'
import type { Column, ImportModel, JsonObject } from './model.ts'

const isEmpty = (o: object): boolean => Object.keys(o).length === 0

/** Declarations without aliases; defaults kept when `withDefaults`. */
function declarations(
  columns: Record<string, Column>,
  withDefaults: boolean,
): JsonObject {
  const out: JsonObject = {}
  for (const [name, c] of Object.entries(columns)) {
    put(out, name, withDefaults && 'v' in c ? { d: c.d, v: c.v } : { d: c.d })
  }
  return out
}

/** The model as a document: a JSON value, not yet text. */
export function exportDocument(model: ImportModel): unknown[] {
  const body: Array<[string, unknown[]]> = []

  const decl: JsonObject = {}
  const { nodes, edges, networkAttributes } = model.columns
  if (!isEmpty(nodes)) decl.nodes = declarations(nodes, true)
  if (!isEmpty(edges)) decl.edges = declarations(edges, true)
  if (!isEmpty(networkAttributes)) {
    decl.networkAttributes = declarations(networkAttributes, false)
  }
  for (const [k, v] of Object.entries(model.otherDeclarations)) put(decl, k, v)
  if (!isEmpty(decl)) body.push(['attributeDeclarations', [decl]])

  if (!isEmpty(model.network)) body.push(['networkAttributes', [model.network]])
  if (model.nodes.length > 0) {
    body.push([
      'nodes',
      model.nodes.map((n) => {
        const node: JsonObject = { id: n.id }
        if (n.x !== undefined) node.x = n.x
        if (n.y !== undefined) node.y = n.y
        if (n.z !== undefined) node.z = n.z
        if (!isEmpty(n.cells)) node.v = n.cells
        return node
      }),
    ])
  }
  if (model.edges.length > 0) {
    body.push([
      'edges',
      model.edges.map((e) => {
        const edge: JsonObject = { id: e.id, s: e.s, t: e.t }
        if (!isEmpty(e.cells)) edge.v = e.cells
        return edge
      }),
    ])
  }

  const { style } = model
  const vp: JsonObject = {}
  if (!isEmpty(style.default)) vp.default = style.default
  if (!isEmpty(style.nodeMapping)) {
    vp.nodeMapping = style.nodeMapping as unknown as JsonObject
  }
  if (!isEmpty(style.edgeMapping)) {
    vp.edgeMapping = style.edgeMapping as unknown as JsonObject
  }
  if (!isEmpty(vp)) body.push(['visualProperties', [vp]])
  if (style.nodeBypasses.length > 0) {
    body.push(['nodeBypasses', style.nodeBypasses])
  }
  if (style.edgeBypasses.length > 0) {
    body.push(['edgeBypasses', style.edgeBypasses])
  }
  if (!isEmpty(style.properties)) {
    body.push(['visualEditorProperties', [{ properties: style.properties }]])
  }

  for (const aspect of model.unknown) body.push([aspect.name, aspect.elements])

  const metaData = body.map(([name, elements]) => ({
    name,
    elementCount: elements.length,
  }))
  const doc: unknown[] = [{ CXVersion: model.version }]
  if (metaData.length > 0) doc.push({ metaData })
  for (const [name, elements] of body) {
    const entry = {}
    put(entry, name, elements)
    doc.push(entry)
  }
  doc.push({ status: [{ success: true }] })
  return doc
}

/** The model as CX2 text, UTF-8 ready. */
export function exportCx2(model: ImportModel): string {
  return JSON.stringify(exportDocument(model))
}
