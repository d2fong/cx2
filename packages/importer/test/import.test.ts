// importCx2 and exportCx2 on small inline documents: EX-2 acceptance, EX-3
// what is kept, EX-4 absent values and defaults, EX-1 and EX-5 on export.
// The root npm test runs every conformance case through tools/import-run.mjs.

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { validateSpec } from '../../validator/src/index.ts'
import {
  cellValue,
  exportCx2,
  importCx2,
  type ImportModel,
} from '../src/index.ts'

const bytes = (value: unknown): Uint8Array =>
  new TextEncoder().encode(JSON.stringify(value))

const doc = (...aspects: unknown[]): unknown[] => [
  { CXVersion: '2.0' },
  ...aspects,
]

function model(value: unknown): ImportModel {
  const result = importCx2(bytes(value))
  assert.equal(result.valid, true, JSON.stringify(result.diagnostics))
  assert.ok(result.model)
  assert.deepEqual(result.dropped, [])
  return result.model
}

/** Export, check EX-1, import again. */
function again(m: ImportModel): ImportModel {
  const text = exportCx2(m)
  const verdict = validateSpec(new TextEncoder().encode(text), {
    profile: 'core',
  })
  assert.equal(verdict.valid, true, JSON.stringify(verdict.diagnostics))
  return model(JSON.parse(text))
}

const declared = doc(
  {
    attributeDeclarations: [
      {
        nodes: {
          name: { d: 'string', a: 'n' },
          weight: { d: 'integer', v: 0 },
          flag: { d: 'boolean', v: false },
          label: { d: 'string', v: '' },
          score: { d: 'double' },
        },
        edges: { interaction: { d: 'string', a: 'i', v: 'pp' } },
        networkAttributes: { title: { d: 'string' } },
      },
    ],
  },
  { networkAttributes: [{ title: 'net' }] },
  {
    nodes: [
      { id: 1, v: { n: 'a', weight: null, score: 2.5 } },
      { id: 2, x: 1, y: 2, v: { weight: 3, flag: true } },
      { id: 3, x: 0, y: 0, z: -1 },
    ],
  },
  {
    edges: [
      { id: 7, s: 1, t: 2, v: { i: 'pd' } },
      { id: 8, s: 2, t: 3 },
    ],
  },
)

describe('importCx2 acceptance (EX-2)', () => {
  it('refuses an invalid document with diagnostics and no model', () => {
    const result = importCx2(bytes(doc({ nodes: [{ id: 'x' }] })))
    assert.equal(result.valid, false)
    assert.equal(result.model, undefined)
    assert.ok(result.diagnostics.some((d) => d.severity === 'error'))
  })

  it('refuses bytes that are not JSON without throwing', () => {
    const result = importCx2(new TextEncoder().encode('[{"CXVersion":'))
    assert.equal(result.valid, false)
    assert.equal(result.model, undefined)
  })

  it('accepts a document without metaData or status, version not 2.0', () => {
    const m = model([{ CXVersion: '2.1' }, { nodes: [{ id: 1 }] }])
    assert.equal(m.version, '2.1')
    assert.deepEqual(m.nodes, [{ id: 1, cells: {} }])
  })
})

describe('importCx2 absent values and defaults (EX-4)', () => {
  const m = model(declared)
  const nodeColumns = m.columns.nodes

  it('stores cells under the full column name, not the alias', () => {
    assert.deepEqual(m.nodes[0]?.cells, { name: 'a', score: 2.5 })
    assert.deepEqual(m.edges[0]?.cells, { interaction: 'pd' })
    assert.deepEqual(Object.keys(nodeColumns), [
      'name',
      'weight',
      'flag',
      'label',
      'score',
    ])
    assert.equal('a' in (nodeColumns.name ?? {}), false)
  })

  it('treats a null cell as absent, never as 0', () => {
    const cells = m.nodes[0]?.cells ?? {}
    assert.equal('weight' in cells, false)
    assert.equal(cellValue(nodeColumns.weight, cells, 'weight'), 0)
  })

  it('keeps falsy defaults as column defaults', () => {
    assert.deepEqual(nodeColumns.weight, { d: 'integer', v: 0 })
    assert.deepEqual(nodeColumns.flag, { d: 'boolean', v: false })
    assert.deepEqual(nodeColumns.label, { d: 'string', v: '' })
    assert.deepEqual(nodeColumns.score, { d: 'double' })
    const cells = m.nodes[2]?.cells ?? {}
    assert.deepEqual(cells, {})
    assert.equal(cellValue(nodeColumns.flag, cells, 'flag'), false)
    assert.equal(cellValue(nodeColumns.label, cells, 'label'), '')
  })

  it('resolves a stored value over the default, and no default to none', () => {
    const cells = m.nodes[1]?.cells ?? {}
    assert.equal(cellValue(nodeColumns.flag, cells, 'flag'), true)
    assert.equal(cellValue(nodeColumns.score, cells, 'score'), undefined)
    assert.equal(
      cellValue(
        m.columns.edges.interaction,
        m.edges[1]?.cells ?? {},
        'interaction',
      ),
      'pp',
    )
  })

  it('keeps network columns without a default', () => {
    assert.deepEqual(m.columns.networkAttributes, { title: { d: 'string' } })
    assert.deepEqual(m.network, { title: 'net' })
  })

  it('sets each absent editor switch to its ST-12 default', () => {
    assert.deepEqual(m.style.properties, {
      nodeSizeLocked: false,
      arrowColorMatchesEdge: false,
      nodeCustomGraphicsSizeSync: true,
    })
    const set = model(
      doc({
        visualEditorProperties: [
          { properties: { nodeSizeLocked: true, nodeImageFit: false } },
        ],
      }),
    )
    assert.deepEqual(set.style.properties, {
      nodeSizeLocked: true,
      arrowColorMatchesEdge: false,
      nodeCustomGraphicsSizeSync: true,
      nodeImageFit: false,
    })
  })
})

describe('importCx2 kept parts (EX-3)', () => {
  it('keeps coordinates, element order and ids', () => {
    const m = model(declared)
    assert.deepEqual(
      m.nodes.map((n) => n.id),
      [1, 2, 3],
    )
    assert.deepEqual(m.nodes[2], { id: 3, x: 0, y: 0, z: -1, cells: {} })
    assert.equal('x' in (m.nodes[0] ?? {}), false)
    assert.deepEqual(m.edges[1], { id: 8, s: 2, t: 3, cells: {} })
  })

  it('keeps the ST-12 view settings', () => {
    const table = {
      nodeTable: { columnConfiguration: [] },
      edgeTable: { columnConfiguration: [] },
    }
    const m = model(
      doc({
        visualEditorProperties: [
          {
            properties: {
              NETWORK_CENTER_X_LOCATION: 10,
              NETWORK_SCALE_FACTOR: 0.5,
              tableDisplayConfiguration: table,
            },
          },
        ],
      }),
    )
    assert.equal(m.style.properties.NETWORK_CENTER_X_LOCATION, 10)
    assert.equal(m.style.properties.NETWORK_SCALE_FACTOR, 0.5)
    assert.deepEqual(m.style.properties.tableDisplayConfiguration, table)
  })

  it('keeps unknown aspects in order; leaves out metaData and status', () => {
    const m = model(
      doc(
        { metaData: [{ name: 'nodes', elementCount: 1 }] },
        { zeta: [{ k: 2 }, { k: 1 }] },
        { nodes: [{ id: 1 }] },
        { cyHiddenAttributes: [] },
        { status: [{ success: true }] },
      ),
    )
    assert.deepEqual(m.unknown, [
      { name: 'zeta', elements: [{ k: 2 }, { k: 1 }] },
      { name: 'cyHiddenAttributes', elements: [] },
    ])
    assert.deepEqual(again(m).unknown, m.unknown)
  })

  it('keeps other declaration keys', () => {
    const m = model(
      doc({
        attributeDeclarations: [{ nodes: {}, cyCustom: { k: 1 } }],
      }),
    )
    assert.deepEqual(m.otherDeclarations, { cyCustom: { k: 1 } })
  })

  it('keeps style values, mappings and bypasses', () => {
    const style = {
      default: { node: { NODE_SHAPE: 'ellipse', NODE_WIDTH: 30 } },
      nodeMapping: {
        NODE_SHAPE: {
          type: 'DISCRETE',
          definition: {
            attribute: 'name',
            map: [{ v: 'a', vp: 'diamond' }],
          },
        },
      },
    }
    const m = model(
      doc(
        { attributeDeclarations: [{ nodes: { name: { d: 'string' } } }] },
        { nodes: [{ id: 1, v: { name: 'a' } }] },
        { visualProperties: [style] },
        { nodeBypasses: [{ id: 1, v: { NODE_WIDTH: 50 } }] },
        {
          visualEditorProperties: [{ properties: { nodeSizeLocked: true } }],
        },
      ),
    )
    assert.deepEqual(m.style.default, style.default)
    assert.deepEqual(m.style.nodeMapping, style.nodeMapping)
    assert.deepEqual(m.style.nodeBypasses, [{ id: 1, v: { NODE_WIDTH: 50 } }])
    // NODE_WIDTH is overridden by nodeSizeLocked and still kept (EX-3).
    assert.equal(again(m).style.default.node !== undefined, true)
    assert.deepEqual(again(m), m)
  })
})

describe('exportCx2 (EX-1, EX-5)', () => {
  it('writes a valid document whose model equals the input model', () => {
    const m = model(declared)
    assert.deepEqual(again(m), m)
  })

  it('writes full names, no nulls, defaults on columns, metaData and status', () => {
    const out = JSON.parse(exportCx2(model(declared))) as Record<
      string,
      unknown
    >[]
    assert.deepEqual(out[0], { CXVersion: '2.0' })
    assert.ok(out[1] && 'metaData' in out[1])
    assert.deepEqual(out.at(-1), { status: [{ success: true }] })
    const text = JSON.stringify(out)
    assert.equal(text.includes('null'), false)
    assert.equal(text.includes('"a":'), false)
    const nodes = out.find((e) => 'nodes' in e)?.nodes
    assert.deepEqual(nodes, [
      { id: 1, v: { name: 'a', score: 2.5 } },
      { id: 2, x: 1, y: 2, v: { weight: 3, flag: true } },
      { id: 3, x: 0, y: 0, z: -1 },
    ])
  })

  it('counts every written aspect in metaData', () => {
    const out = JSON.parse(exportCx2(model(declared))) as Record<
      string,
      unknown[]
    >[]
    const counts = Object.fromEntries(
      (out[1]?.metaData as { name: string; elementCount: number }[]).map(
        (e) => [e.name, e.elementCount],
      ),
    )
    assert.equal(counts.nodes, 3)
    assert.equal(counts.edges, 2)
    assert.equal(counts.attributeDeclarations, 1)
  })

  it('round-trips an unknown aspect named __proto__ as data', () => {
    const m = model(JSON.parse('[{"CXVersion":"2.0"},{"__proto__":[{"k":1}]}]'))
    assert.deepEqual(m.unknown, [{ name: '__proto__', elements: [{ k: 1 }] }])
    assert.deepEqual(again(m).unknown, m.unknown)
  })
})
