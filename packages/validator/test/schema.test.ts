// The checker generated from spec/core.schema.json (src/schema.gen.ts)
// against ajv over every conformance case, then its error shape.

import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { isDeepStrictEqual } from 'node:util'

import Ajv from 'ajv/dist/2020.js'

import { readSpec } from '../src/read.ts'
import { coreSchemaErrors, matchesCoreSchema } from '../src/schema.gen.ts'

const ROOT = join(import.meta.dirname, '../../..')
const CONFORMANCE = join(ROOT, 'conformance')
const coreSchema = JSON.parse(
  readFileSync(join(ROOT, 'spec/core.schema.json'), 'utf8'),
) as Record<string, unknown>
const ajvAccepts = new Ajv({ allErrors: false, strict: false }).compile(
  coreSchema,
)

const cases = readdirSync(CONFORMANCE, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.cx2'))
  .sort()

interface Verdict {
  readonly file: string
  readonly generated: 'accept' | 'reject'
  readonly ajv: 'accept' | 'reject'
}

const verdict = (ok: boolean) => (ok ? 'accept' : 'reject')

const verdicts: Verdict[] = []
let unreadable = 0
for (const file of cases) {
  const { value } = readSpec(readFileSync(join(CONFORMANCE, file)))
  if (value === undefined) {
    unreadable++
    continue
  }
  verdicts.push({
    file,
    generated: verdict(coreSchemaErrors(value).length === 0),
    ajv: verdict(ajvAccepts(value)),
  })
}

describe('schema.gen.ts against ajv', () => {
  // Counts follow the cases, so they are checked as ranges, not pinned:
  // every new conformance case would otherwise break this file.
  it('reads every conformance case', () => {
    assert.ok(cases.length > 200, String(cases.length))
    // Cases readSpec gives no value for: not UTF-8, or not JSON.
    assert.equal(unreadable, 4)
  })

  it('accepts and rejects the same cases', () => {
    assert.deepEqual(
      verdicts.filter((entry) => entry.generated !== entry.ajv),
      [],
    )
  })

  it('rejects some parsed cases and accepts the rest', () => {
    const rejected = verdicts.filter((entry) => entry.generated === 'reject')
    assert.equal(verdicts.length, cases.length - unreadable)
    assert.ok(rejected.length > 0 && rejected.length < verdicts.length)
  })

  it('matchesCoreSchema agrees with coreSchemaErrors', () => {
    for (const file of cases) {
      const { value } = readSpec(readFileSync(join(CONFORMANCE, file)))
      if (value !== undefined) {
        assert.equal(
          matchesCoreSchema(value),
          coreSchemaErrors(value).length === 0,
          file,
        )
      }
    }
  })
})

describe('coreSchemaErrors', () => {
  const document = (aspects: readonly unknown[]): unknown[] => [
    { CXVersion: '2.0' },
    ...aspects,
  ]
  const continuous = (map: readonly unknown[]) => ({
    visualProperties: [
      {
        default: { network: {}, node: {}, edge: {} },
        nodeMapping: {
          NODE_WIDTH: {
            type: 'CONTINUOUS',
            definition: { attribute: 'w', type: 'double', map },
          },
        },
      },
    ],
  })
  const contains = (list: readonly unknown[], item: unknown): void => {
    assert.ok(
      list.some((entry) => isDeepStrictEqual(entry, item)),
      `no ${JSON.stringify(item)} in ${JSON.stringify(list)}`,
    )
  }

  it('accepts a minimal document', () => {
    assert.deepEqual(coreSchemaErrors(document([])), [])
  })

  it('gives the instance path and keyword', () => {
    const errors = coreSchemaErrors(
      document([{ nodes: [{ id: 0 }, { id: 'a' }] }]),
    )
    contains(errors, {
      path: '/1/nodes/1/id',
      keyword: 'type',
      message: 'not integer',
      rule: 'NW-1',
    })
  })

  it('escapes a key in the path', () => {
    const errors = coreSchemaErrors(
      document([{ nodes: [{ id: 0, 'a/b~c': 1 }] }]),
    )
    contains(errors, {
      path: '/1/nodes/0/a~1b~0c',
      keyword: 'not',
      message: 'matches a forbidden schema',
      rule: 'FL-5',
    })
  })

  it('names the rule of a schema whose description cites one', () => {
    const errors = coreSchemaErrors(
      document([
        continuous([
          { max: 1, maxVPValue: 1, includeMax: true },
          { min: 1, minVPValue: 2, includeMin: false },
          { minVPValue: 3, includeMin: true },
        ]),
      ]),
    )
    const path = '/1/visualProperties/0/nodeMapping/NODE_WIDTH/definition/map/2'
    contains(errors, {
      path,
      keyword: 'dependentRequired',
      message: 'minVPValue without min',
      rule: 'ST-8',
    })
    assert.ok(
      errors.some(
        (e) => e.path === path && e.keyword === 'anyOf' && e.rule === 'ST-8',
      ),
      JSON.stringify(errors),
    )
  })

  it('stops at the first error in matchesCoreSchema', () => {
    assert.equal(matchesCoreSchema(document([])), true)
    assert.equal(matchesCoreSchema([]), false)
    assert.equal(matchesCoreSchema({}), false)
  })
})
