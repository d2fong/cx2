#!/usr/bin/env node
// Imports a CX2 file into the import model and exports it again.
//
//   node bin/cx2-import.ts <in.cx2> <out.cx2>
//
// Exit 0 and <out.cx2> written when the input is valid core CX2. Exit 1 and
// no file when the importer refuses it; each error goes to stderr. Exit 2 on
// bad usage or an unreadable input file. This is the `--command` contract of tools/import-run.mjs.

import { readFileSync, writeFileSync } from 'node:fs'

import { exportCx2, importCx2 } from '../src/index.ts'

const [input, output, ...rest] = process.argv.slice(2)
if (input === undefined || output === undefined || rest.length > 0) {
  process.stderr.write('usage: cx2-import <in.cx2> <out.cx2>\n')
  process.exit(2)
}

let bytes: Uint8Array
try {
  bytes = readFileSync(input)
} catch (e) {
  process.stderr.write(`${input}: cannot read: ${(e as Error).message}\n`)
  process.exit(2)
}

const result = importCx2(bytes)
if (result.model === undefined) {
  for (const d of result.diagnostics) {
    if (d.severity === 'error') {
      process.stderr.write(
        `${input}: ${d.rule} ${d.path || '/'}: ${d.message}\n`,
      )
    }
  }
  process.exit(1)
}
for (const path of result.dropped) {
  process.stderr.write(`${input}: dropped ${path}\n`)
}
writeFileSync(output, exportCx2(result.model))
