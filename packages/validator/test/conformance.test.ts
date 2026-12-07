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
}

function load(folder: string): { dir: string; cases: Case[] } {
  const dir = join(ROOT, folder)
  const manifest = JSON.parse(
    readFileSync(join(dir, 'manifest.json'), 'utf8'),
  ) as { cases: Case[] }
  return { dir, cases: manifest.cases }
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
  const { dir, cases } = load('core')
  for (const entry of cases) {
    it(entry.file, () => {
      const result = validateSpec(readFileSync(join(dir, entry.file)), {
        profile: 'core',
      })
      const rules = errorRules(result)
      assert.equal(result.valid, entry.expect === 'valid', `got [${rules.join(' ')}]`)
      if (entry.expect === 'invalid') {
        assert.ok(
          (entry.rules ?? []).some((rule) => rules.includes(rule)),
          `wants one of [${sorted(entry.rules).join(' ')}], got [${rules.join(' ')}]`,
        )
      }
    })
  }
})

describe('streamable', () => {
  const { dir, cases } = load('streamable')
  for (const entry of cases) {
    it(entry.file, () => {
      const bytes = readFileSync(join(dir, entry.file))
      const core = validateSpec(bytes, { profile: 'core' })
      const streamable = validateSpec(bytes, { profile: 'streamable' })
      assert.equal(core.valid, entry.core === 'valid', 'core field')
      assert.equal(streamable.valid, entry.expect === 'streamable', 'expect field')
      assert.deepEqual(errorRules(streamable, 'SD-'), sorted(entry.rules))
    })
  }
})

describe('extensions/hcx', () => {
  const { dir, cases } = load('extensions/hcx')
  for (const entry of cases) {
    it(entry.file, () => {
      const result = validateSpec(readFileSync(join(dir, entry.file)), {
        profile: 'core',
      })
      assert.ok(result.valid, 'valid core CX2')
      assert.equal(result.hcx, entry.expect)
      assert.deepEqual(errorRules(result, 'HCX-'), sorted(entry.rules))
    })
  }
})

describe('extensions/custom-graphics', () => {
  const { dir, cases } = load('extensions/custom-graphics')
  for (const entry of cases) {
    it(entry.file, () => {
      const result = validateSpec(readFileSync(join(dir, entry.file)), {
        profile: 'core',
      })
      assert.ok(result.valid, 'valid core CX2')
      assert.equal(result.customGraphics, entry.expect)
      assert.deepEqual(errorRules(result, 'CG-'), sorted(entry.rules))
    })
  }
})
