// Runs every conformance case and compares the result with its manifest.
// Usage lines below. Manifests: core, HCX, custom graphics, streamable, real files.
// Usage: node tools/run.mjs            run all manifests
//        node tools/run.mjs <file>...  print the result for each file

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import Ajv from 'ajv/dist/2020.js'
import { checkCore as checkCoreAjv, coreSchema } from './core.mjs'
import { compileSchema } from './schema.mjs'
import { checkHcx } from './hcx.mjs'
import { checkCustomGraphics } from './custom-graphics.mjs'
import { checkStreamable } from './streamable.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'conformance')
const rulesOf = (problems) => [...new Set(problems.map((p) => p.split(':')[0]))].sort()
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort())
const hcxResult = (doc) => {
  const result = doc === undefined || !Array.isArray(doc) ? undefined : checkHcx(doc)
  return result === undefined
    ? { state: 'not-hcx', rules: [] }
    : { state: result.valid ? 'valid' : 'invalid', rules: rulesOf(result.problems), problems: result.problems }
}

const graphicsResult = (doc) => {
  const result = doc === undefined || !Array.isArray(doc) ? undefined : checkCustomGraphics(doc)
  return result === undefined
    ? { state: 'none', rules: [] }
    : { state: result.valid ? 'valid' : 'invalid', rules: rulesOf(result.problems), problems: result.problems }
}
const streamResult = (doc) => {
  if (doc === undefined || !Array.isArray(doc)) return { state: 'not-streamable', rules: [], problems: [] }
  const result = checkStreamable(doc)
  return { state: result.streamable ? 'streamable' : 'not-streamable', rules: rulesOf(result.problems), problems: result.problems }
}

// Every core check runs twice: core.schema.json under ajv, and under
// tools/schema.mjs (no dependencies, ECMA-262 patterns). The two must give
// the same schema verdict and the same core verdict on every document, so
// each manifest verdict below holds under both.
const localSchema = compileSchema(coreSchema)
const disagreements = []
let schemaRuns = 0
const checkCore = (input, file) => {
  const ajv = checkCoreAjv(input)
  const local = checkCoreAjv(input, localSchema)
  schemaRuns++
  if (ajv.schema !== local.schema || ajv.valid !== local.valid) {
    disagreements.push(`${file}: ajv says ${ajv.schema ? 'match' : 'no match'}, tools/schema.mjs says ${local.schema ? 'match' : `no match ${localSchema(local.doc).slice(0, 3).join('; ')}`}`)
  }
  return ajv
}

const files = process.argv.slice(2)
if (files.length > 0) {
  for (const file of files) {
    const core = checkCore(readFileSync(file), file)
    const hcx = hcxResult(core.doc)
    console.log(file)
    console.log(`  core: ${core.valid ? 'valid' : 'invalid'}`)
    for (const p of core.problems) console.log(`    ${p}`)
    console.log(`  hcx: ${hcx.state}`)
    for (const p of hcx.problems ?? []) console.log(`    ${p}`)
    const graphics = graphicsResult(core.doc)
    console.log(`  custom graphics: ${graphics.state}`)
    for (const p of graphics.problems ?? []) console.log(`    ${p}`)
    const stream = streamResult(core.doc)
    console.log(`  streamable: ${stream.state === 'streamable' ? 'yes' : 'no'}`)
    for (const p of stream.problems) console.log(`    ${p}`)
  }
  process.exit(0)
}

let total = 0
const failures = []
const load = (dir) => JSON.parse(readFileSync(join(root, dir, 'manifest.json'), 'utf8'))
const read = (dir, file) => readFileSync(join(root, dir, file))

// Manifest format: every manifest matches conformance/manifest.schema.json,
// and every rule id it names is defined in a spec page.
const validateManifest = new Ajv({ allErrors: true, strict: false }).compile(
  JSON.parse(readFileSync(join(root, 'manifest.schema.json'), 'utf8')),
)
const specDir = join(root, '..', 'spec')
const defined = new Set(
  ['core.md', 'streamable.md', 'extensions/hcx.md', 'extensions/custom-graphics.md'].flatMap((page) =>
    [...readFileSync(join(specDir, page), 'utf8').matchAll(/^\*\*([A-Z]+-[0-9]+) — /gm)].map((m) => m[1]),
  ),
)
const ruleKeys = ['rules', 'targets', 'hcxRules', 'streamableRules']
for (const dir of ['core', 'streamable', 'extensions/hcx', 'extensions/custom-graphics', 'real']) {
  const manifest = load(dir)
  if (!validateManifest(manifest)) {
    for (const e of validateManifest.errors) failures.push(`${dir}/manifest.json${e.instancePath}: ${e.message}`)
    continue
  }
  const seen = new Set()
  for (const c of manifest.cases) {
    if (seen.has(c.file)) failures.push(`${dir}/manifest.json: ${c.file} is listed twice`)
    seen.add(c.file)
    for (const id of ruleKeys.flatMap((key) => c[key] ?? [])) {
      if (!defined.has(id)) failures.push(`${dir}/manifest.json: ${c.file} names ${id}, which no spec page defines`)
    }
  }
}

// Core cases: expect is the core result. Rule ids are not compared: a schema
// failure carries no rule id.
for (const c of load('core').cases) {
  total++
  const core = checkCore(read('core', c.file), c.file)
  const got = core.valid ? 'valid' : 'invalid'
  if (got !== c.expect) failures.push(`${c.file}: core expected ${c.expect}, got ${got} ${core.problems.join('; ')}`)
}

// HCX cases: each is valid core CX2; expect and rules are the HCX result.
for (const c of load('extensions/hcx').cases) {
  total++
  const file = `extensions/hcx/${c.file}`
  const core = checkCore(read('extensions/hcx', c.file), file)
  if (!core.valid) failures.push(`${file}: not valid core CX2: ${core.problems.join('; ')}`)
  const hcx = hcxResult(core.doc)
  if (hcx.state !== c.expect || !same(hcx.rules, c.rules ?? [])) {
    failures.push(`${file}: hcx expected ${c.expect} ${c.rules ?? ''}, got ${hcx.state} ${hcx.rules}`)
  }
}

// Custom graphics cases: each is valid core CX2; expect and rules are the custom graphics result.
for (const c of load('extensions/custom-graphics').cases) {
  total++
  const file = `extensions/custom-graphics/${c.file}`
  const core = checkCore(read('extensions/custom-graphics', c.file), file)
  if (!core.valid) failures.push(`${file}: not valid core CX2: ${core.problems.join('; ')}`)
  const graphics = graphicsResult(core.doc)
  if (graphics.state !== c.expect || !same(graphics.rules, c.rules ?? [])) {
    failures.push(`${file}: custom graphics expected ${c.expect} ${c.rules ?? ''}, got ${graphics.state} ${graphics.rules}`)
  }
}

// Streamable cases: core is the core result of the file as written; expect and rules are the streamable result.
for (const c of load('streamable').cases) {
  total++
  const file = `streamable/${c.file}`
  const core = checkCore(read('streamable', c.file), file)
  const got = core.valid ? 'valid' : 'invalid'
  if (got !== c.core) failures.push(`${file}: core expected ${c.core}, got ${got} ${core.problems.slice(0, 3).join('; ')}`)
  const stream = streamResult(core.doc)
  if (stream.state !== c.expect || !same(stream.rules, c.rules ?? [])) {
    failures.push(`${file}: expected ${c.expect} ${c.rules ?? ''}, got ${stream.state} ${stream.rules} ${stream.problems.join('; ')}`)
  }
}

// Real files: core, hcx, custom graphics and streamable results.
for (const c of load('real').cases) {
  total++
  const file = `real/${c.file}`
  const core = checkCore(read('real', c.file), file)
  const got = core.valid ? 'valid' : 'invalid'
  if (got !== c.core) failures.push(`${file}: core expected ${c.core}, got ${got} ${core.problems.slice(0, 3).join('; ')}`)
  const hcx = hcxResult(core.doc)
  if (hcx.state !== (c.hcx ?? 'not-hcx') || !same(hcx.rules, c.hcxRules ?? [])) {
    failures.push(`${file}: hcx expected ${c.hcx ?? 'not-hcx'} ${c.hcxRules ?? ''}, got ${hcx.state} ${hcx.rules}`)
  }
  const graphics = graphicsResult(core.doc)
  if (graphics.state !== (c.customGraphics ?? 'none')) failures.push(`${file}: custom graphics expected ${c.customGraphics ?? 'none'}, got ${graphics.state} ${graphics.problems ?? ''}`)
  const stream = streamResult(core.doc)
  if (stream.state !== (c.streamable ?? 'streamable') || !same(stream.rules, c.streamableRules ?? [])) {
    failures.push(`${file}: expected ${c.streamable ?? 'streamable'} ${c.streamableRules ?? ''}, got ${stream.state} ${stream.rules}`)
  }
}

for (const d of disagreements) failures.push(d)
for (const f of failures) console.log(`FAIL ${f}`)
console.log(`${total} cases, ${failures.length} failures; 5 manifests checked against manifest.schema.json`)
console.log(`core.schema.json under ajv and tools/schema.mjs: ${schemaRuns} documents, ${disagreements.length} disagreements`)
process.exit(failures.length === 0 ? 0 : 1)
