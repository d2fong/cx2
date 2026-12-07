#!/usr/bin/env node
// Validates CX2 files against the spec and prints each diagnostic.
//
//   node bin/cx2-validate.ts [--streamable] [--json] <file.cx2>...
//
// Exit 0 when every file is valid, 1 when one is not, 2 on bad usage.

import { readFileSync } from 'node:fs'

import { validateSpec } from '../src/index.ts'

const args = process.argv.slice(2)
const profile = args.includes('--streamable') ? 'streamable' : 'core'
const json = args.includes('--json')
const files = args.filter((a) => !a.startsWith('--'))
if (files.length === 0) {
  process.stderr.write(
    'usage: cx2-validate [--streamable] [--json] <file.cx2>...\n',
  )
  process.exit(2)
}

let failed = false
for (const file of files) {
  const result = validateSpec(readFileSync(file), { profile })
  if (!result.valid) failed = true
  if (json) {
    process.stdout.write(JSON.stringify({ file, ...result }) + '\n')
    continue
  }
  const verdict = result.valid ? 'valid' : 'invalid'
  process.stdout.write(
    `${file}: ${verdict} (${profile}; hcx ${result.hcx}; custom graphics ${result.customGraphics})\n`,
  )
  for (const d of result.diagnostics) {
    process.stdout.write(`  ${d.severity} ${d.rule} ${d.path || '/'}: ${d.message}\n`)
  }
}
process.exit(failed ? 1 : 0)
