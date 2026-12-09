// importCx2: reads a CX2 document into the import model of spec/core.md
// section 6. Acceptance (EX-2) is the core verdict of packages/validator.
// The model keeps every part EX-3 names, so `dropped` is always empty.

import {
  validateSpec,
  type SpecDiagnostic,
} from '../../validator/src/index.ts'
import type {
  Bypass,
  Column,
  ImportEdge,
  ImportModel,
  ImportNode,
  Json,
  JsonObject,
  Mapping,
  UnknownAspect,
} from './model.ts'

/** Aspects core.md defines. Every other name is an unknown aspect (UA-1). */
export const CORE_ASPECTS: ReadonlySet<string> = new Set([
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

/** ST-12 switches with a stated default, and that default (EX-4). */
export const EDITOR_SWITCHES: Readonly<Record<string, boolean>> = {
  nodeSizeLocked: false,
  arrowColorMatchesEdge: false,
  nodeCustomGraphicsSizeSync: true,
}

export interface ImportResult {
  /** The core verdict: no diagnostic with severity `error`. */
  readonly valid: boolean
  /** Every diagnostic of `validateSpec` with the core profile. */
  readonly diagnostics: SpecDiagnostic[]
  /** Present when `valid`. */
  readonly model?: ImportModel
  /** JSON Pointers of parts not kept (EX-3). Always empty here. */
  readonly dropped: string[]
}

const TABLES = ['nodes', 'edges', 'networkAttributes'] as const

const isObject = (v: unknown): v is JsonObject =>
  v !== null && typeof v === 'object' && !Array.isArray(v)

/** Sets an own property, so a key `__proto__` stays data. */
export function put(target: object, key: string, value: unknown): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  })
}

/** Every aspect's elements by name, in document order (FL-3: one each). */
function aspects(doc: unknown[]): Map<string, unknown[]> {
  const out = new Map<string, unknown[]>()
  for (const entry of doc.slice(1)) {
    for (const [name, elements] of Object.entries(entry as JsonObject)) {
      out.set(name, elements as unknown[])
    }
  }
  return out
}

interface Table {
  readonly columns: Record<string, Column>
  /** Column name or alias to column name. */
  readonly keys: Map<string, string>
}

function table(section: Json | undefined, withDefaults: boolean): Table {
  const columns: Record<string, Column> = {}
  const keys = new Map<string, string>()
  if (!isObject(section)) return { columns, keys }
  for (const [name, c] of Object.entries(section)) {
    const column = c as JsonObject
    const kept: Column =
      withDefaults && 'v' in column
        ? { d: column.d as string, v: column.v as Json }
        : { d: column.d as string }
    put(columns, name, kept)
    keys.set(name, name)
  }
  for (const [name, c] of Object.entries(section)) {
    const alias = (c as JsonObject).a
    if (typeof alias === 'string') keys.set(alias, name)
  }
  return { columns, keys }
}

/** Stored cells under full column names, without `null` cells (EX-4). */
function cells(t: Table, values: unknown): JsonObject {
  const out: JsonObject = {}
  if (!isObject(values)) return out
  for (const [key, value] of Object.entries(values)) {
    if (value !== null) put(out, t.keys.get(key) ?? key, value)
  }
  return out
}

function mappings(group: unknown): Record<string, Mapping> {
  const out: Record<string, Mapping> = {}
  if (!isObject(group)) return out
  for (const [property, m] of Object.entries(group)) put(out, property, m)
  return out
}

function bypasses(elements: unknown[] | undefined): Bypass[] {
  return (elements ?? []).map((b) => {
    const { id, v } = b as { id: number; v: JsonObject }
    return { id, v }
  })
}

/** The import model of a document that is valid core CX2. */
export function readModel(doc: unknown[]): ImportModel {
  const all = aspects(doc)
  const decl = (all.get('attributeDeclarations')?.[0] ?? {}) as JsonObject
  const nodeTable = table(decl.nodes, true)
  const edgeTable = table(decl.edges, true)
  const networkTable = table(decl.networkAttributes, false)
  const otherDeclarations: JsonObject = {}
  for (const [k, v] of Object.entries(decl)) {
    if (!(TABLES as readonly string[]).includes(k)) put(otherDeclarations, k, v)
  }

  const nodes: ImportNode[] = (all.get('nodes') ?? []).map((element) => {
    const n = element as JsonObject
    const node: { -readonly [K in keyof ImportNode]: ImportNode[K] } = {
      id: n.id as number,
      cells: cells(nodeTable, n.v),
    }
    if ('x' in n) node.x = n.x as number
    if ('y' in n) node.y = n.y as number
    if ('z' in n) node.z = n.z as number
    return node
  })
  const edges: ImportEdge[] = (all.get('edges') ?? []).map((element) => {
    const e = element as JsonObject
    return {
      id: e.id as number,
      s: e.s as number,
      t: e.t as number,
      cells: cells(edgeTable, e.v),
    }
  })
  const network = cells(networkTable, all.get('networkAttributes')?.[0])

  const vp = (all.get('visualProperties')?.[0] ?? {}) as JsonObject
  const editor = all.get('visualEditorProperties')?.[0] as
    | JsonObject
    | undefined
  const properties: JsonObject = { ...EDITOR_SWITCHES }
  if (isObject(editor?.properties)) {
    for (const [k, v] of Object.entries(editor.properties)) {
      put(properties, k, v)
    }
  }

  const unknown: UnknownAspect[] = []
  for (const [name, elements] of all) {
    if (!CORE_ASPECTS.has(name)) {
      unknown.push({ name, elements: elements as JsonObject[] })
    }
  }

  return {
    version: (doc[0] as JsonObject).CXVersion as string,
    columns: {
      nodes: nodeTable.columns,
      edges: edgeTable.columns,
      networkAttributes: networkTable.columns,
    },
    otherDeclarations,
    nodes,
    edges,
    network,
    style: {
      default: isObject(vp.default) ? vp.default : {},
      nodeMapping: mappings(vp.nodeMapping),
      edgeMapping: mappings(vp.edgeMapping),
      nodeBypasses: bypasses(all.get('nodeBypasses')),
      edgeBypasses: bypasses(all.get('edgeBypasses')),
      properties,
    },
    unknown,
  }
}

/**
 * Reads CX2 bytes. A document that is not valid core CX2 gives
 * `valid: false`, its diagnostics and no model. Never throws on input.
 */
export function importCx2(bytes: Uint8Array): ImportResult {
  const verdict = validateSpec(bytes, { profile: 'core' })
  if (!verdict.valid) {
    return { valid: false, diagnostics: verdict.diagnostics, dropped: [] }
  }
  const doc = JSON.parse(new TextDecoder().decode(bytes)) as unknown[]
  return {
    valid: true,
    diagnostics: verdict.diagnostics,
    model: readModel(doc),
    dropped: [],
  }
}

/**
 * The resolved value of one cell (EX-4): the stored value, else the column
 * default, else `undefined` (no value).
 */
export function cellValue(
  column: Column | undefined,
  cells: JsonObject,
  name: string,
): Json | undefined {
  if (Object.hasOwn(cells, name)) return cells[name]
  return column !== undefined && 'v' in column ? column.v : undefined
}
