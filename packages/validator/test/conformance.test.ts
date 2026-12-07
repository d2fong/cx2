// Runs validateSpec on every case in conformance/ and compares each result
// with its manifest: core, streamable, HCX and custom graphics.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'

import { validateSpec, type SpecValidation } from '../src/index.ts'

const ROOT = join(import.meta.dirname, '../../../conformance')

interface Case {
  readonly file: string
  readonly expect: string
  readonly core?: 'valid' | 'invalid'
  readonly rules?: readonly string[]
  readonly targets?: readonly string[]
}

type RuleMatch = 'complete' | 'any'

function load(folder: string): {
  dir: string
  cases: Case[]
  ruleMatch: RuleMatch
} {
  const dir = join(ROOT, folder)
  const manifest = JSON.parse(
    readFileSync(join(dir, 'manifest.json'), 'utf8'),
  ) as { cases: Case[]; ruleMatch: RuleMatch }
  return { dir, cases: manifest.cases, ruleMatch: manifest.ruleMatch }
}

/**
 * Compares the rules a validator reported with a case, as the manifest's
 * `ruleMatch` reads `rules` (conformance/manifest.schema.json). A case with
 * `targets` passes each rule it names.
 */
function assertRules(
  match: RuleMatch,
  got: readonly string[],
  entry: Case,
): void {
  for (const rule of entry.targets ?? []) {
    assert.ok(!got.includes(rule), `targets ${rule}, got [${got.join(' ')}]`)
  }
  if (match === 'complete') {
    assert.deepEqual(got, sorted(entry.rules))
  } else if (entry.rules !== undefined) {
    assert.ok(
      entry.rules.some((rule) => got.includes(rule)),
      `wants one of [${sorted(entry.rules).join(' ')}], got [${got.join(' ')}]`,
    )
  }
}

function errorRules(result: SpecValidation, prefix = ''): string[] {
  return [
    ...new Set(
      result.diagnostics
        .filter((d) => d.severity === 'error' && d.rule.startsWith(prefix))
        .map((d) => d.rule as string),
    ),
  ].sort()
}

const sorted = (rules: readonly string[] | undefined): string[] =>
  [...(rules ?? [])].sort()

describe('core', () => {
  const { dir, cases, ruleMatch } = load('core')
  for (const entry of cases) {
    it(entry.file, () => {
      const result = validateSpec(readFileSync(join(dir, entry.file)), {
        profile: 'core',
      })
      const rules = errorRules(result)
      assert.equal(result.valid, entry.expect === 'valid', `got [${rules.join(' ')}]`)
      assertRules(ruleMatch, rules, entry)
    })
  }
})

describe('streamable', () => {
  const { dir, cases, ruleMatch } = load('streamable')
  for (const entry of cases) {
    it(entry.file, () => {
      const bytes = readFileSync(join(dir, entry.file))
      const core = validateSpec(bytes, { profile: 'core' })
      const streamable = validateSpec(bytes, { profile: 'streamable' })
      assert.equal(core.valid, entry.core === 'valid', 'core field')
      assert.equal(streamable.valid, entry.expect === 'streamable', 'expect field')
      assertRules(ruleMatch, errorRules(streamable, 'SD-'), entry)
    })
  }
})

describe('extensions/hcx', () => {
  const { dir, cases, ruleMatch } = load('extensions/hcx')
  for (const entry of cases) {
    it(entry.file, () => {
      const result = validateSpec(readFileSync(join(dir, entry.file)), {
        profile: 'core',
      })
      assert.ok(result.valid, 'valid core CX2')
      assert.equal(result.hcx, entry.expect)
      assertRules(ruleMatch, errorRules(result, 'HCX-'), entry)
    })
  }
})

describe('extensions/custom-graphics', () => {
  const { dir, cases, ruleMatch } = load('extensions/custom-graphics')
  for (const entry of cases) {
    it(entry.file, () => {
      const result = validateSpec(readFileSync(join(dir, entry.file)), {
        profile: 'core',
      })
      assert.ok(result.valid, 'valid core CX2')
      assert.equal(result.customGraphics, entry.expect)
      assertRules(ruleMatch, errorRules(result, 'CG-'), entry)
    })
  }
})
