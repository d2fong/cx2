// readSpec: FL-1, FL-6 and FL-8 on small inline documents, then on the core
// conformance cases.

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'

import { firstInvalidUtf8, readSpec } from '../src/read.ts'

const encode = (text: string): Uint8Array => new TextEncoder().encode(text)

const rules = (bytes: Uint8Array): string[] =>
  readSpec(bytes).diagnostics.map((d) => `${d.rule} ${d.path}`)

describe('readSpec', () => {
  it('parses a valid document with no diagnostic', () => {
    const read = readSpec(encode('[{"CXVersion":"2.0"},{"nodes":[]}]'))
    assert.deepEqual(read.diagnostics, [])
    assert.deepEqual(read.value, [{ CXVersion: '2.0' }, { nodes: [] }])
  })

  it('reports FL-8 for a UTF-8 byte order mark and still parses', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...encode('[]')])
    const read = readSpec(bytes)
    assert.deepEqual(
      read.diagnostics.map((d) => d.rule),
      ['FL-8'],
    )
    assert.equal(
      read.diagnostics[0]?.message,
      'The document starts with a UTF-8 byte order mark.',
    )
    assert.deepEqual(read.value, [])
  })

  it('reports FL-8 for UTF-16 with and without a byte order mark', () => {
    assert.deepEqual(readSpec(new Uint8Array([0xff, 0xfe, 0x5b, 0, 0x5d, 0])), {
      diagnostics: [
        {
          rule: 'FL-8',
          severity: 'error',
          path: '',
          message: 'The document is encoded as UTF-16LE, not UTF-8.',
        },
      ],
    })
    assert.deepEqual(rules(new Uint8Array([0, 0x5b, 0, 0x5d])), ['FL-8 '])
  })

  it('reports FL-8 with the offset of the first invalid byte', () => {
    const bytes = new Uint8Array([...encode('["caf'), 0xe9, ...encode('"]')])
    const read = readSpec(bytes)
    assert.equal(read.value, undefined)
    assert.equal(
      read.diagnostics[0]?.message,
      'The document is not valid UTF-8 at byte 5.',
    )
  })

  it('finds the first invalid UTF-8 byte', () => {
    assert.equal(firstInvalidUtf8(encode('aé€😀')), 10)
    assert.equal(firstInvalidUtf8(new Uint8Array([0x61, 0xc0, 0x80])), 1)
    assert.equal(firstInvalidUtf8(new Uint8Array([0xed, 0xa0, 0x80])), 0)
    assert.equal(firstInvalidUtf8(new Uint8Array([0x61, 0xe2, 0x82])), 1)
  })

  it('reports FL-1 for text JSON.parse refuses', () => {
    const read = readSpec(encode('[{"CXVersion":"2.0"},'))
    assert.equal(read.value, undefined)
    assert.deepEqual(
      read.diagnostics.map((d) => d.rule),
      ['FL-1'],
    )
    assert.match(read.diagnostics[0]?.message ?? '', /^The document is not JSON: /)
  })

  it('reports FL-6 at the pointer of each repeated key', () => {
    const text =
      '[{"CXVersion":"2.0"},{"nodes":[{"id":1},{"id":2,"v":{"a/b":1,"a\\/b":2},"id":3}]}]'
    const read = readSpec(encode(text))
    assert.deepEqual(read.diagnostics, [
      {
        rule: 'FL-6',
        severity: 'error',
        path: '/1/nodes/1/v/a~1b',
        message: 'The object repeats the key "a/b".',
      },
      {
        rule: 'FL-6',
        severity: 'error',
        path: '/1/nodes/1/id',
        message: 'The object repeats the key "id".',
      },
    ])
    assert.deepEqual(read.value, [
      { CXVersion: '2.0' },
      { nodes: [{ id: 1 }, { id: 3, v: { 'a/b': 2 } }] },
    ])
  })

  it('ignores keys that repeat across objects or sit in strings', () => {
    const text = '[{"a":"{\\"a\\":1,\\"a\\":2}"},{"a":1},{"b":["a","a"]}]'
    assert.deepEqual(rules(encode(text)), [])
  })

  it('ends strings at the right quote at every offset in a word', () => {
    for (let pad = 0; pad < 8; pad++) {
      const filler = 'x'.repeat(pad)
      // A value ending in an escaped backslash, then one holding an
      // escaped quote that looks like a key.
      const text = `{"a":"${filler}\\\\","b":"${filler}\\",\\"a\\":","a":1}`
      assert.deepEqual(rules(encode(text)), ['FL-6 /a'], text)
    }
  })

  it('finds a repeat among more keys than the list holds', () => {
    const members = Array.from({ length: 40 }, (_, k) => `"k${k}":${k}`)
    const text = `{${members.join(',')},"k7":0}`
    assert.deepEqual(rules(encode(text)), ['FL-6 /k7'])
  })
})

interface Case {
  readonly file: string
  readonly rules?: readonly string[]
}

const CORE = join(import.meta.dirname, '../../../conformance/core')

// Each core case readSpec reports on, with the rules it reports. FL-6 here
// is the duplicate-key half of the rule; the manifest's other FL-6 cases are
// schema cases, which pass the byte reader.
const READ_FINDINGS: Readonly<Record<string, readonly string[]>> = {
  'cases/ER7.cx2': ['FL-1'],
  'cases/FL-1-NAN.cx2': ['FL-1'],
  'cases/FL-10-DEPTH-65.cx2': ['FL-10'],
  'cases/FL-8-LONE-SURROGATE.cx2': ['FL-8'],
  'cases/FL-6-REPEATED-KEY-ESCAPED.cx2': ['FL-6'],
  'cases/FL-6-REPEATED-KEY.cx2': ['FL-6'],
  'cases/FL-8-BOM.cx2': ['FL-8'],
  'cases/FL-8-UTF16.cx2': ['FL-8'],
  'cases/FL-8-LATIN1.cx2': ['FL-8'],
}

describe('readSpec on the core conformance cases', () => {
  const manifest = JSON.parse(
    readFileSync(join(CORE, 'manifest.json'), 'utf8'),
  ) as { cases: Case[] }
  const found: Record<string, string[]> = {}
  for (const entry of manifest.cases) {
    const read = readSpec(readFileSync(join(CORE, entry.file)))
    if (read.diagnostics.length > 0) {
      found[entry.file] = [...new Set(read.diagnostics.map((d) => d.rule))]
    }
  }

  it('reports only the listed cases, each with its rule', () => {
    assert.deepEqual(found, READ_FINDINGS)
  })

  it('gives every FL-8 case and ER7 its rule from the manifest', () => {
    for (const entry of manifest.cases) {
      const name = entry.file
      if (entry.rules?.includes('FL-8') || name === 'cases/ER7.cx2') {
        assert.deepEqual(found[name], entry.rules, name)
      }
    }
  })
})
