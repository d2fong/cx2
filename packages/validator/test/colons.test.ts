// The FL-6 fast path of src/colons.ts: the WebAssembly colon count against a
// byte loop, the parsed key count, and readSpec's FL-6 with and without it.

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  buildColonScanner,
  CHUNK,
  COLON_MODULE,
  colonScanner,
  outsideColons,
  parsedKeys,
  prototypeClean,
} from '../src/colons.ts'
import { checkDuplicateKeys, readSpec } from '../src/read.ts'
import type { SpecDiagnostic } from '../src/rules.ts'

const encode = (text: string): Uint8Array => new TextEncoder().encode(text)

/** The outside-string colon count, one byte at a time. */
function reference(bytes: Uint8Array): number {
  let inString = false
  let escaped = false
  let count = 0
  for (const b of bytes) {
    if (escaped) escaped = false
    else if (inString) {
      if (b === 0x5c) escaped = true
      else if (b === 0x22) inString = false
    } else if (b === 0x22) inString = true
    else if (b === 0x3a) count++
  }
  return count
}

/** A seeded generator, so a failure repeats. */
function random(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x80000000
  }
}

/** JSON-shaped text heavy in quotes, escapes and colons on both sides. */
function noisyJson(next: () => number, members: number): string {
  const pieces = ['a', ':', '\\"', '\\\\', '\\u0022', 'é', 'xxxxxxxxxxxxxxxx']
  const str = (): string => {
    let s = ''
    const n = Math.floor(next() * 12)
    for (let k = 0; k < n; k++) {
      s += pieces[Math.floor(next() * pieces.length)] as string
    }
    return `"${s}"`
  }
  const parts: string[] = []
  for (let k = 0; k < members; k++) {
    parts.push(`${str()}:${next() < 0.3 ? `{${str()}:${str()}}` : str()}`)
  }
  return `{${parts.join(',')}}`
}

const scanner = colonScanner()

describe('colonScanner', () => {
  it('builds in Node, whose WebAssembly has SIMD', () => {
    assert.notEqual(scanner, undefined)
    assert.ok(COLON_MODULE.length < 1024)
  })

  it('counts outside-string colons as the byte loop does, at any chunk size', () => {
    if (scanner === undefined) throw new Error('no scanner')
    const next = random(207)
    for (let round = 0; round < 40; round++) {
      const bytes = encode(noisyJson(next, 1 + Math.floor(next() * 60)))
      const expected = reference(bytes)
      for (const chunk of [1, 2, 7, 15, 16, 17, 31, 32, 33, 64, CHUNK]) {
        assert.equal(outsideColons(scanner, bytes, chunk), expected, `chunk ${chunk}`)
      }
    }
  })

  it('carries a backslash and a quote across a 64 KB boundary', () => {
    if (scanner === undefined) throw new Error('no scanner')
    // A key whose escaped quote starts at byte CHUNK - 1 + shift: each shift
    // puts the boundary at another byte of `\":\\"`.
    for (let shift = -3; shift <= 3; shift++) {
      const head = '{"'
      const fill = 'x'.repeat(CHUNK - head.length - 1 + shift)
      const text = `${head}${fill}\\":\\\\":1,"z":{"y":":"}}`
      const bytes = encode(text)
      assert.equal(typeof JSON.parse(text), 'object')
      assert.equal(outsideColons(scanner, bytes), reference(bytes), `shift ${shift}`)
      assert.equal(reference(bytes), 3)
    }
  })
})

describe('parsedKeys', () => {
  it('counts every own key, a __proto__ key included', () => {
    const value: unknown = JSON.parse(
      '[{"a":1,"b":{"c":[{"d":2}]}},{"__proto__":{"e":3}},[],null,"x:"]',
    )
    assert.equal(parsedKeys(value), 6)
    assert.equal(prototypeClean(), true)
  })

  it('walks a nesting deeper than the call stack', () => {
    const depth = 200_000
    const text = `${'{"a":'.repeat(depth)}1${'}'.repeat(depth)}`
    assert.equal(parsedKeys(JSON.parse(text)), depth)
  })
})

const rules = (text: string): string[] =>
  readSpec(encode(text)).diagnostics.map((d) => `${d.rule} ${d.path}`)

describe('FL-6 through the colon count', () => {
  it('finds a plain repeated key', () => {
    assert.deepEqual(rules('[{"a":1,"b":{"c":1,"c":2}}]'), ['FL-6 /0/b/c'])
  })

  it('finds a key repeated through a unicode escape', () => {
    assert.deepEqual(rules('{"a":1,"\\u0061":2}'), ['FL-6 /a'])
  })

  it('finds a repeated __proto__ key and passes a single one', () => {
    assert.deepEqual(rules('{"__proto__":1,"__proto__":2}'), ['FL-6 /__proto__'])
    assert.deepEqual(rules('{"__proto__":{"a":1},"b":"__proto__:"}'), [])
  })

  it('passes colons, quotes and backslashes inside strings', () => {
    assert.deepEqual(rules('{"a:\\"b":"c\\\\:d","e":["f:g"]}'), [])
  })

  it('reports the same without the scanner, by the full scan', () => {
    const texts = [
      '[{"a":1,"b":{"c":1,"c":2}}]',
      '{"a":1,"\\u0061":2}',
      '{"__proto__":1,"__proto__":2}',
      '{"a:\\"b":"c\\\\:d","e":["f:g"]}',
    ]
    for (const text of texts) {
      const bytes = encode(text)
      const withScanner: SpecDiagnostic[] = []
      const without: SpecDiagnostic[] = []
      checkDuplicateKeys(bytes, JSON.parse(text), withScanner, scanner)
      checkDuplicateKeys(bytes, JSON.parse(text), without, undefined)
      assert.deepEqual(without, withScanner, text)
    }
  })

  it('returns undefined when WebAssembly or SIMD is unavailable or blocked', () => {
    const unused = (() => ({})) as never
    const blocked = (() => {
      throw new Error('WASM blocked by CSP')
    }) as never
    assert.equal(buildColonScanner(null), undefined)
    assert.equal(
      buildColonScanner({
        validate: () => false,
        Module: unused,
        Instance: unused,
      }),
      undefined,
    )
    assert.equal(
      buildColonScanner({
        validate: () => true,
        Module: blocked,
        Instance: unused,
      }),
      undefined,
    )
  })

  it('finds a repeat on either side of a 64 KB boundary', () => {
    for (const shift of [-8, 0, 8]) {
      const head = '{"k":"'
      const fill = 'x'.repeat(CHUNK - head.length - 4 + shift)
      const text = `${head}${fill}\\\\","k":2}`
      assert.deepEqual(rules(text), ['FL-6 /k'], `shift ${shift}`)
    }
  })
})
