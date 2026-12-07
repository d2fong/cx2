// validateSpec on small inline documents: the core rules checked in code,
// the streamable profile, HCX and custom graphics. conformance.test.ts runs
// the manifest cases.

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { validateSpec } from '../src/validate.ts'

const core = { profile: 'core' } as const

const doc = (...aspects: unknown[]): unknown[] => [
  { CXVersion: '2.0' },
  ...aspects,
]

/** Distinct error rules of a parsed document. */
function rules(value: unknown): string[] {
  const { diagnostics } = validateSpec(value, core)
  return [
    ...new Set(
      diagnostics.filter((d) => d.severity === 'error').map((d) => d.rule),
    ),
  ].sort()
}

const declarations = (nodes: unknown) => ({
  attributeDeclarations: [{ nodes }],
})

const continuous = (map: unknown[]) => ({
  visualProperties: [
    {
      nodeMapping: {
        NODE_WIDTH: {
          type: 'CONTINUOUS',
          definition: { attribute: 'w', type: 'double', map },
        },
      },
    },
  ],
})

describe('validateSpec', () => {
  it('accepts bytes and a parsed value alike', () => {
    const value = doc({ nodes: [{ id: 1 }] })
    const bytes = new TextEncoder().encode(JSON.stringify(value))
    const result = {
      valid: true,
      hcx: 'not-hcx',
      customGraphics: 'none',
      diagnostics: [],
    }
    assert.deepEqual(validateSpec(bytes, core), result)
    assert.deepEqual(validateSpec(value, core), result)
  })

  it('stops after readSpec when the bytes are not JSON', () => {
    const result = validateSpec(new TextEncoder().encode('[{'), core)
    assert.equal(result.valid, false)
    assert.deepEqual(
      result.diagnostics.map((d) => d.rule),
      ['FL-1'],
    )
  })

  it('reports repeated node and edge ids and missing endpoints', () => {
    assert.deepEqual(
      rules(
        doc(
          { nodes: [{ id: 1 }, { id: 1 }] },
          {
            edges: [
              { id: 1, s: 1, t: 1 },
              { id: 1, s: 1, t: 9 },
            ],
          },
        ),
      ),
      ['NW-1', 'NW-2', 'NW-3'],
    )
  })

  it('lets a node and an edge share an id', () => {
    assert.deepEqual(
      rules(doc({ nodes: [{ id: 1 }] }, { edges: [{ id: 1, s: 1, t: 1 }] })),
      [],
    )
  })

  it('checks values against declared types', () => {
    const nodes = {
      i: { d: 'integer' },
      l: { d: 'long' },
      s: { d: 'list_of_string' },
    }
    const check = (v: unknown, expected: string[]): void => {
      assert.deepEqual(
        rules(doc(declarations(nodes), { nodes: [{ id: 1, v }] })),
        expected,
      )
    }
    check({ i: 3000000000 }, ['NW-6'])
    check({ l: 3000000000 }, [])
    check({ i: null }, [])
    check({ s: ['a', 1] }, ['NW-6'])
    check({ x: 1 }, ['NW-4'])
  })

  it('checks network attributes against their declarations', () => {
    const value = doc(
      {
        attributeDeclarations: [{ networkAttributes: { n: { d: 'double' } } }],
      },
      { networkAttributes: [{ n: 'one', m: 1 }] },
    )
    assert.deepEqual(rules(value), ['NW-4', 'NW-6'])
  })

  it('requires the alias in v and unique aliases', () => {
    const nodes = {
      name: { d: 'string', a: 'n' },
      kind: { d: 'string', a: 'kind' },
    }
    assert.deepEqual(
      rules(
        doc(declarations(nodes), {
          nodes: [{ id: 1, v: { n: 'a', kind: 'b' } }],
        }),
      ),
      [],
    )
    assert.deepEqual(
      rules(doc(declarations(nodes), { nodes: [{ id: 1, v: { name: 'a' } }] })),
      ['NW-10'],
    )
    assert.deepEqual(
      rules(
        doc(
          declarations({
            name: { d: 'string', a: 'n' },
            score: { d: 'double', a: 'name' },
          }),
        ),
      ),
      ['NW-9'],
    )
  })

  it('reports a repeated aspect and a bypass of a missing element', () => {
    assert.deepEqual(rules(doc({ nodes: [{ id: 1 }] }, { nodes: [] })), [
      'FL-3',
    ])
    assert.deepEqual(
      rules(doc({ nodes: [] }, { nodeBypasses: [{ id: 4, v: {} }] })),
      ['ST-10'],
    )
  })

  it('reports a repeated discrete key', () => {
    const value = doc({
      visualProperties: [
        {
          nodeMapping: {
            NODE_SHAPE: {
              type: 'DISCRETE',
              definition: {
                attribute: 'k',
                map: [
                  { v: 'a', vp: 'ellipse' },
                  { v: 'a', vp: 'diamond' },
                  { v: 1, vp: 'diamond' },
                ],
              },
            },
          },
        },
      ],
    })
    assert.deepEqual(rules(value), ['ST-7'])
  })

  it('checks the bounds shared by continuous ranges', () => {
    const first = { max: 5, maxVPValue: 10, includeMax: true }
    const last = (value: number, include: boolean) => ({
      min: 5,
      minVPValue: value,
      includeMin: include,
    })
    assert.deepEqual(rules(doc(continuous([first, last(20, false)]))), [])
    assert.deepEqual(rules(doc(continuous([first, last(10, true)]))), [])
    assert.deepEqual(rules(doc(continuous([first, last(20, true)]))), ['ST-8'])
    assert.deepEqual(
      rules(
        doc(continuous([{ ...first, includeMax: false }, last(20, false)])),
      ),
      ['ST-8'],
    )
    const gap = { min: 6, minVPValue: 20, includeMin: true }
    assert.deepEqual(rules(doc(continuous([first, gap]))), ['ST-8'])
  })
})

const streamable = { profile: 'streamable' } as const

function streamableRules(value: unknown): string[] {
  const { diagnostics } = validateSpec(value, streamable)
  return [
    ...new Set(
      diagnostics.filter((d) => d.severity === 'error').map((d) => d.rule),
    ),
  ].sort()
}

const meta = (counts: Record<string, number>) => ({
  metaData: Object.entries(counts).map(([name, elementCount]) => ({
    name,
    elementCount,
  })),
})
const done = { status: [{ success: true }] }

describe('validateSpec streamable profile', () => {
  it('accepts a minimal streamable document', () => {
    assert.deepEqual(
      streamableRules(doc(meta({ nodes: 1 }), { nodes: [{ id: 1 }] }, done)),
      [],
    )
  })

  it('warns on a status error text with success true', () => {
    const result = validateSpec(
      doc(meta({}), { status: [{ success: true, error: 'late' }] }),
      streamable,
    )
    assert.equal(result.valid, true)
    assert.deepEqual(
      result.diagnostics.map((d) => [d.rule, d.severity]),
      [['SD-1', 'warning']],
    )
  })

  it('requires a terminal status and a metaData entry', () => {
    assert.deepEqual(streamableRules(doc({ nodes: [] })), ['SD-1', 'SD-2'])
    assert.deepEqual(streamableRules(doc(meta({}), done, { nodes: [] })), [
      'SD-1',
    ])
  })

  it('runs core without the second metaData entry', () => {
    const value = doc(
      { metaData: [{ name: 'nodes' }] },
      { nodes: [{ id: 1 }] },
      meta({ nodes: 1 }),
      done,
    )
    assert.deepEqual(streamableRules(value), [])
    assert.deepEqual(rules(value), ['FL-3'])
    assert.deepEqual(
      streamableRules(doc(meta({}), meta({}), meta({}), done)).sort(),
      ['FL-3', 'SD-2'],
    )
  })

  it('checks other aspects in the second metaData entry', () => {
    const value = doc(meta({}), { ...meta({}), nodes: [{ id: 'x' }] }, done)
    const { valid, diagnostics } = validateSpec(value, streamable)
    assert.equal(valid, false)
    assert.ok(diagnostics.map((d) => d.rule).includes('FL-2'))
    assert.ok(diagnostics.map((d) => d.path).includes('/2/nodes/0/id'))
  })

  it('lets post-metadata replace a pre-metadata count', () => {
    const nodes = { nodes: [{ id: 1 }, { id: 2 }] }
    assert.deepEqual(
      streamableRules(doc(meta({ nodes: 9 }), nodes, meta({ nodes: 2 }), done)),
      [],
    )
    assert.deepEqual(
      streamableRules(doc(meta({ nodes: 2 }), nodes, meta({ nodes: 9 }), done)),
      ['SD-4'],
    )
  })

  it('requires declarations only before aspects that use them', () => {
    const declared = declarations({ name: { d: 'string' } })
    assert.deepEqual(
      streamableRules(
        doc(meta({}), { nodes: [{ id: 1 }] }, declared, { edges: [] }, done),
      ),
      [],
    )
    assert.deepEqual(
      streamableRules(
        doc(meta({}), { nodes: [{ id: 1, v: { name: 'a' } }] }, declared, done),
      ),
      ['SD-5'],
    )
  })

  it('rejects mixed positioned and unpositioned nodes', () => {
    const nodes = { nodes: [{ id: 1, x: 0, y: 0 }, { id: 2 }] }
    assert.deepEqual(streamableRules(doc(meta({}), nodes, done)), ['SD-7'])
    assert.deepEqual(rules(doc(nodes)), [])
  })
})

const hierarchy = (
  nodeColumns: Record<string, unknown>,
  nodes: unknown[],
  edges: unknown[],
  network: Record<string, unknown> = {},
) =>
  doc(
    {
      attributeDeclarations: [
        {
          networkAttributes: {
            ndexSchema: { d: 'string' },
            'HCX::modelFileCount': { d: 'integer' },
            'HCX::interactionNetworkUUID': { d: 'string' },
          },
          nodes: nodeColumns,
        },
      ],
    },
    {
      networkAttributes: [
        {
          ndexSchema: 'hierarchy_v0.1',
          'HCX::modelFileCount': 2,
          'HCX::interactionNetworkUUID': 'u',
          ...network,
        },
      ],
    },
    { nodes },
    { edges },
  )

function hcxRules(value: unknown): string[] {
  const { diagnostics } = validateSpec(value, core)
  return [
    ...new Set(
      diagnostics
        .filter((d) => d.severity === 'error' && d.rule.startsWith('HCX-'))
        .map((d) => d.rule),
    ),
  ].sort()
}

const members = { 'HCX::members': { d: 'list_of_integer', a: 'm' } }
const edge = { id: 0, s: 0, t: 1 }

describe('validateSpec HCX extension', () => {
  it('reports a valid hierarchy and keeps core validity apart', () => {
    const value = hierarchy(
      members,
      [
        { id: 0, v: { m: [] } },
        { id: 1, v: { m: [1] } },
      ],
      [edge],
    )
    assert.deepEqual(validateSpec(value, core), {
      valid: true,
      hcx: 'valid',
      customGraphics: 'none',
      diagnostics: [],
    })
    const broken = hierarchy(members, [{ id: 0 }, { id: 1 }], [edge])
    const result = validateSpec(broken, core)
    assert.equal(result.valid, true)
    assert.equal(result.hcx, 'invalid')
    assert.deepEqual(hcxRules(broken), ['HCX-7'])
  })

  it('uses the column default as the node value', () => {
    const value = hierarchy(
      { 'HCX::members': { d: 'list_of_integer', v: [] } },
      [{ id: 0 }, { id: 1 }],
      [edge],
    )
    assert.equal(validateSpec(value, core).hcx, 'valid')
  })

  // A null cell is no value and resolves to the column default (NW-7).
  it('resolves a null member cell to the column default', () => {
    const nullMembers = [
      { id: 0, v: { 'HCX::members': null } },
      { id: 1, v: { 'HCX::members': [1] } },
    ]
    const withDefault = hierarchy(
      { 'HCX::members': { d: 'list_of_integer', v: [] } },
      nullMembers,
      [edge],
    )
    assert.equal(validateSpec(withDefault, core).hcx, 'valid')
    assert.deepEqual(hcxRules(withDefault), [])
    const noDefault = hierarchy(
      { 'HCX::members': { d: 'list_of_integer' } },
      nullMembers,
      [edge],
    )
    assert.deepEqual(hcxRules(noDefault), ['HCX-7'])
  })

  it('resolves a null root flag to the column default', () => {
    const nodes = [
      { id: 0, v: { m: [], 'HCX::isRoot': true } },
      { id: 1, v: { m: [], 'HCX::isRoot': null } },
    ]
    const flag = (v: boolean) => ({ d: 'boolean', v })
    assert.deepEqual(
      hcxRules(
        hierarchy({ ...members, 'HCX::isRoot': flag(false) }, nodes, [edge]),
      ),
      [],
    )
    assert.deepEqual(
      hcxRules(
        hierarchy({ ...members, 'HCX::isRoot': flag(true) }, nodes, [edge]),
      ),
      ['HCX-5'],
    )
  })

  it('notes stray HCX columns in a non-HCX document', () => {
    const value = hierarchy(members, [{ id: 0, v: { m: [] } }], [], {
      ndexSchema: 'other',
    })
    const result = validateSpec(value, core)
    assert.equal(result.hcx, 'not-hcx')
    assert.deepEqual(
      result.diagnostics.map((d) => [d.rule, d.severity]),
      [
        ['HCX-1', 'info'],
        ['HCX-1', 'info'],
        ['HCX-1', 'info'],
      ],
    )
  })

  it('checks the root flag against the edges', () => {
    const flagged = { ...members, 'HCX::isRoot': { d: 'boolean' } }
    const node = (id: number, isRoot: boolean) => ({
      id,
      v: { m: [], 'HCX::isRoot': isRoot },
    })
    assert.deepEqual(
      hcxRules(hierarchy(flagged, [node(0, true), node(1, false)], [edge])),
      [],
    )
    assert.deepEqual(
      hcxRules(hierarchy(flagged, [node(0, true), node(1, true)], [edge])),
      ['HCX-5'],
    )
    assert.deepEqual(
      hcxRules(hierarchy(flagged, [node(0, false), node(1, false)], [edge])),
      ['HCX-5'],
    )
  })

  it('reports repeated members under an alias', () => {
    assert.deepEqual(
      hcxRules(
        hierarchy(
          members,
          [
            { id: 0, v: { m: [] } },
            { id: 1, v: { m: [2, 2] } },
          ],
          [edge],
        ),
      ),
      ['HCX-8'],
    )
  })
})

const pie = (properties: Record<string, unknown>) => ({
  type: 'chart',
  name: 'org.cytoscape.PieChart',
  properties,
})

const styled = (graphic: unknown) =>
  doc(declarations({ a: { d: 'double' } }), {
    visualProperties: [
      { default: { node: { NODE_CUSTOMGRAPHICS_3: graphic } } },
    ],
  })

function cgRules(value: unknown): string[] {
  const { diagnostics } = validateSpec(value, core)
  return [
    ...new Set(
      diagnostics
        .filter((d) => d.severity === 'error' && d.rule.startsWith('CG-'))
        .map((d) => d.rule),
    ),
  ].sort()
}

describe('validateSpec custom graphics extension', () => {
  it('keeps core validity apart', () => {
    const value = styled(pie({ cy_dataColumns: ['a'] }))
    const result = validateSpec(value, core)
    assert.equal(result.valid, true)
    assert.equal(result.customGraphics, 'invalid')
    assert.deepEqual(cgRules(value), ['CG-4'])
    const good = validateSpec(
      styled(pie({ cy_dataColumns: ['a'], cy_colors: ['#00FF00'] })),
      core,
    )
    assert.equal(good.customGraphics, 'valid')
    assert.deepEqual(good.diagnostics, [])
  })

  it('warns on an undeclared data column', () => {
    const value = styled(pie({ cy_dataColumns: ['b'], cy_colors: ['#000000'] }))
    const result = validateSpec(value, core)
    assert.equal(result.customGraphics, 'valid')
    assert.deepEqual(
      result.diagnostics.map((d) => [d.rule, d.severity, d.path]),
      [
        [
          'CG-3',
          'warning',
          '/2/visualProperties/0/default/node/NODE_CUSTOMGRAPHICS_3/properties/cy_dataColumns/0',
        ],
      ],
    )
  })

  it('ignores unlisted keys named after Object.prototype members', () => {
    const extra = JSON.parse(
      '{"toString":1,"constructor":1,"hasOwnProperty":1,"__proto__":1}',
    ) as Record<string, unknown>
    const result = validateSpec(
      styled(pie({ cy_dataColumns: ['a'], cy_colors: ['#000000'], ...extra })),
      core,
    )
    assert.equal(result.customGraphics, 'valid')
    assert.deepEqual(result.diagnostics, [])
  })

  it('reports a wrong type as CG-3 only', () => {
    assert.deepEqual(
      cgRules(styled(pie({ cy_dataColumns: 'a', cy_colors: ['red'] }))),
      ['CG-3'],
    )
    assert.deepEqual(
      cgRules(
        styled(
          pie({ cy_dataColumns: ['a'], cy_colors: ['#000000'], cy_range: [1] }),
        ),
      ),
      ['CG-3'],
    )
  })

  it('checks gradient stops', () => {
    const gradient = (fractions: unknown, colors: unknown) =>
      styled({
        type: 'chart',
        name: 'org.cytoscape.LinearGradient',
        properties: {
          cy_gradientFractions: fractions,
          cy_gradientColors: colors,
        },
      })
    const two = ['#000000', '#FFFFFF']
    assert.deepEqual(cgRules(gradient([0, 1], two)), [])
    assert.deepEqual(cgRules(gradient([0, 1.5], two)), ['CG-5'])
    assert.deepEqual(cgRules(gradient([0.5, 0.5], two)), ['CG-5'])
    assert.deepEqual(cgRules(gradient([0, 0.5, 1], two)), ['CG-5'])
  })

  it('rejects type none and a mismatched type', () => {
    assert.deepEqual(
      cgRules(styled({ type: 'none', name: 'none', properties: {} })),
      ['CG-1'],
    )
    assert.deepEqual(
      cgRules(
        styled({
          type: 'chart',
          name: 'org.cytoscape.ding.customgraphics.image.SVGCustomGraphics',
          properties: { url: 'https://x', id: 1 },
        }),
      ),
      ['CG-1'],
    )
  })
})
