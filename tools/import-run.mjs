// Importer conformance run (core.md section 6, EX-2 to EX-5). Every case
// whose core result is valid goes through an importer and its exporter; the
// output must be valid and hold the same model (tools/model.mjs).
// Usage: node tools/import-run.mjs                      packages/importer in process, plus self-checks
//        node tools/import-run.mjs --command '<cmd>'    any importer: {in} and {out} name the files
// With --command, a non-zero exit or no output file counts as a refusal (EX-2).
// npm test runs both: in process, and --command with packages/importer's CLI.
// The run cannot see an importer's drop reports: a case with a reported drop
// (EX-3) fails here, and the implementer lists it.

import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { checkCore } from './core.mjs'
import { compareModels } from './model.mjs'
import { exportCx2, importCx2 } from '../packages/importer/src/index.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'conformance')
const load = (dir) => JSON.parse(readFileSync(join(root, dir, 'manifest.json'), 'utf8'))

/** Every case path whose core result is valid, once each. */
function validCases() {
  const paths = new Set()
  const add = (dir, file) => paths.add(resolve(root, dir, file))
  for (const c of load('core').cases) if (c.expect === 'valid') add('core', c.file)
  for (const c of load('streamable').cases) if (c.core === 'valid') add('streamable', c.file)
  for (const c of load('extensions/hcx').cases) add('extensions/hcx', c.file)
  for (const c of load('extensions/custom-graphics').cases) add('extensions/custom-graphics', c.file)
  for (const c of load('real').cases) if (c.core === 'valid') add('real', c.file)
  return [...paths].sort()
}

const flag = process.argv.indexOf('--command')
const command = flag === -1 ? undefined : process.argv[flag + 1]
const work = command === undefined ? undefined : mkdtempSync(join(tmpdir(), 'cx2-import-'))

/** The exported text for one case, or undefined when the importer refuses it. */
function importAndExport(path, i) {
  if (command === undefined) {
    const result = importCx2(readFileSync(path))
    return result.model === undefined ? undefined : exportCx2(result.model)
  }
  const out = join(work, `${i}.cx2`)
  const cmd = command.replaceAll('{in}', JSON.stringify(path)).replaceAll('{out}', JSON.stringify(out))
  const run = spawnSync(cmd, { shell: true, stdio: ['ignore', 'ignore', 'inherit'] })
  return run.status === 0 && existsSync(out) ? readFileSync(out, 'utf8') : undefined
}

/** Why a round trip of `doc` through `exported` fails, or undefined. */
function check(doc, exported) {
  if (exported === undefined) return 'EX-2: importer refused a valid document'
  const again = checkCore(Buffer.from(exported, 'utf8'))
  if (!again.valid) return `EX-1: export is invalid: ${again.problems.slice(0, 3).join('; ')}`
  const parts = compareModels(doc, again.doc)
  return parts.length === 0 ? undefined : `EX-5: model differs in ${parts.join(', ')}`
}

const failures = []
const cases = validCases()
cases.forEach((path, i) => {
  const core = checkCore(readFileSync(path))
  const name = path.slice(root.length + 1)
  if (!core.valid) {
    failures.push(`${name}: listed as core-valid, got ${core.problems.slice(0, 3).join('; ')}`)
    return
  }
  const reason = check(core.doc, importAndExport(path, i))
  if (reason !== undefined) failures.push(`${name}: ${reason}`)
})

// Self-checks: the comparison must catch each loss EX-3 and EX-4 forbid and
// ignore each difference EX-5 allows. Reference run only.
let selfChecks = 0
if (command === undefined) {
  const base = [
    { CXVersion: '2.0' },
    {
      attributeDeclarations: [
        {
          nodes: { name: { d: 'string', a: 'n' }, weight: { d: 'integer', v: 0 } },
          edges: { flag: { d: 'boolean', v: false } },
        },
      ],
    },
    { nodes: [{ id: 1, v: { n: 'a', weight: null } }, { id: 2, x: 1, y: 2 }] },
    { edges: [{ id: 1, s: 1, t: 2 }] },
    {
      visualProperties: [
        {
          nodeMapping: {
            NODE_SHAPE: {
              type: 'DISCRETE',
              definition: {
                attribute: 'name',
                map: [
                  { v: 'a', vp: 'ellipse' },
                  { v: 'b', vp: 'diamond' },
                ],
              },
            },
          },
        },
      ],
    },
    { cyHiddenAttributes: [{ k: 1 }] },
    { status: [{ success: true }] },
  ]
  const edit = (f) => {
    const doc = structuredClone(base)
    f(doc)
    return JSON.stringify(doc)
  }
  const expectations = [
    ['a null cell given a value', (d) => (d[2].nodes[0].v.weight = 1), false],
    ['a falsy default dropped', (d) => delete d[1].attributeDeclarations[0].edges.flag.v, false],
    ['an unknown aspect dropped', (d) => d.splice(5, 1), false],
    ['a coordinate dropped', (d) => (d[2].nodes = [d[2].nodes[0], { id: 2 }]), false],
    ['a discrete entry changed', (d) => (d[4].visualProperties[0].nodeMapping.NODE_SHAPE.definition.map[1].vp = 'hexagon'), false],
    ['an alias replaced by the full name', (d) => (d[2].nodes[0].v = { name: 'a' }, delete d[1].attributeDeclarations[0].nodes.name.a), true],
    ['a null cell left out', (d) => delete d[2].nodes[0].v.weight, true],
    ['a default copied into an element', (d) => (d[2].nodes[1].v = { weight: 0 }), true],
    ['discrete entries reordered', (d) => d[4].visualProperties[0].nodeMapping.NODE_SHAPE.definition.map.reverse(), true],
    ['status dropped', (d) => d.pop(), true],
    ['an editor switch written at its default', (d) => d.push({ visualEditorProperties: [{ properties: { nodeSizeLocked: false } }] }), true],
  ]
  for (const [what, f, equal] of expectations) {
    selfChecks++
    const reason = check(base, edit(f))
    if ((reason === undefined) !== equal) {
      failures.push(`self-check "${what}": expected ${equal ? 'equal' : 'a difference'}, got ${reason ?? 'equal'}`)
    }
  }
}

for (const f of failures) console.log(`FAIL ${f}`)
const total = cases.length + selfChecks
console.log(`import: ${cases.length} valid cases, ${selfChecks} self-checks, ${total - failures.length} pass`)
process.exit(failures.length === 0 ? 0 : 1)
