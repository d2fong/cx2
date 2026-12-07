// SPEC_RULES against the rule blocks of the pages in spec/, re-extracted
// from the markdown.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { isDeepStrictEqual } from 'node:util'

import { SPEC_RULE_BY_ID, SPEC_RULES, type SpecRule } from '../src/rules.ts'

const SPEC_DIR = join(import.meta.dirname, '../../../spec')
const PAGES = [
  'core.md',
  'streamable.md',
  'extensions/hcx.md',
  'extensions/custom-graphics.md',
] as const
// Pages and files that cite rules without defining any.
const CITING = ['core-decisions.md', 'core.schema.json']

const HEADER = /^\*\*([A-Z]+-\d+) — (.+):\*\*$/
const ID = /\b(?:NW|ST|FL|UA|EX|SD|HCX|CG)-\d+\b/g

function read(page: string): string {
  return readFileSync(join(SPEC_DIR, page), 'utf8')
}

// Every `**<ID> — <title>:**` block of a page, with the bullet lines that
// follow it. Tables and numbered lists inside the block are skipped; a
// heading, rule, code fence or prose line ends it.
function extract(page: (typeof PAGES)[number]): SpecRule[] {
  const rules: SpecRule[] = []
  let section = ''
  let current: { rule: SpecRule; text: string[] } | undefined
  for (const line of read(page).split('\n')) {
    const header = HEADER.exec(line)
    if (current !== undefined && header === null) {
      if (/^\s*- /.test(line)) {
        current.text.push(line)
        continue
      }
      if (line.trim() === '' || /^\s*(\||\d+\. )/.test(line)) continue
      current = undefined
    }
    if (line.startsWith('## ')) section = line.slice(3)
    if (header === null) continue
    const text: string[] = []
    const rule: SpecRule = {
      id: header[1] ?? '',
      page,
      section,
      title: header[2] ?? '',
      level: 'MUST',
      text,
    }
    current = { rule, text }
    rules.push(rule)
  }
  return rules.map((rule) => ({
    ...rule,
    level: rule.text.some((t) => /\bMUST\b/.test(t)) ? 'MUST' : 'SHOULD',
  }))
}

const extracted = PAGES.flatMap(extract)

describe('SPEC_RULES', () => {
  it('holds the rule ids the pages define, once each', () => {
    const ids = SPEC_RULES.map((rule) => rule.id)
    assert.equal(new Set(ids).size, ids.length)
    assert.deepEqual(new Set(ids), new Set(extracted.map((rule) => rule.id)))
    assert.equal(SPEC_RULE_BY_ID.size, ids.length)
  })

  it('covers every rule family of the pages', () => {
    const families = new Set(SPEC_RULES.map((rule) => rule.id.split('-')[0]))
    assert.deepEqual(
      [...families].sort(),
      ['CG', 'EX', 'FL', 'HCX', 'NW', 'SD', 'ST', 'UA'].sort(),
    )
    // NW 14, ST 12, FL 10, UA 1, EX 5, SD 7, HCX 8, CG 5.
    assert.equal(SPEC_RULES.length, 62)
  })

  it('matches each block: page, section, title, level, bullets', () => {
    const differ = extracted
      .filter(
        (rule) =>
          !isDeepStrictEqual(SPEC_RULE_BY_ID.get(rule.id as never), rule),
      )
      .map((rule) => rule.id)
    assert.deepEqual(differ, [])
  })

  it('every rule id cited anywhere in spec/ is defined', () => {
    const cited = new Set(
      [...PAGES, ...CITING].flatMap((page) => read(page).match(ID) ?? []),
    )
    const undefinedIds = [...cited].filter(
      (id) => !SPEC_RULE_BY_ID.has(id as never),
    )
    assert.deepEqual(undefinedIds, [])
  })
})
