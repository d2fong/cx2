# cx2-importer

Example importer and exporter for the CX2 spec in this repository. It reads a document into the import model of `spec/core.md` section 6, as plain JSON, and writes the model back as a document.

- TypeScript, no runtime dependencies. Node 22.18 or later runs the `.ts` files directly.
- Acceptance (`EX-2`) is the core verdict of [`packages/validator`](../validator/), imported by relative path.
- Passes `tools/import-run.mjs` on every core-valid case, in process and through its CLI.
- Not normative. Where it and `spec/` disagree, `spec/` wins.

## Use

```bash
cd packages/importer
npm test                                   # unit tests on inline documents
node bin/cx2-import.ts in.cx2 out.cx2      # import, then export
```

```ts
import { readFileSync } from 'node:fs'
import { cellValue, exportCx2, importCx2 } from './src/index.ts'

const result = importCx2(readFileSync('network.cx2'))
result.valid        // the core verdict of validateSpec
result.diagnostics  // validateSpec's diagnostics: { rule, severity, path, message }[]
result.model        // the import model; absent when not valid
result.dropped      // JSON Pointers of parts not kept (EX-3); always [] here

const m = result.model!
const node = m.nodes[0]!
cellValue(m.columns.nodes.weight, node.cells, 'weight') // stored value, else default, else undefined

const text = exportCx2(m) // a valid CX2 document (EX-1)
```

`importCx2` takes bytes, not a string: the validator checks `FL-8` (UTF-8, no BOM) and `FL-6` (no repeated keys) on the raw input. It never throws on input.

## The model

`core.md` lets an importer hold the model in any form. This shape is one form, not part of the spec.

| Field | Holds |
| --- | --- |
| `version` | The descriptor's `CXVersion` string |
| `columns.nodes`, `columns.edges` | Full column name to `{ d, v? }`; `v` is the column default. No aliases |
| `columns.networkAttributes` | Full column name to `{ d }` |
| `otherDeclarations` | `attributeDeclarations` keys other than the three tables |
| `nodes` | `{ id, x?, y?, z?, cells }[]`, in document order |
| `edges` | `{ id, s, t, cells }[]`, in document order |
| `network` | The network row |
| `style.default` | The `visualProperties` `default` object |
| `style.nodeMapping`, `style.edgeMapping` | Property name to `{ type, definition }`, as written |
| `style.nodeBypasses`, `style.edgeBypasses` | `{ id, v }[]`, in document order |
| `style.properties` | The `visualEditorProperties` `properties` object, absent `ST-12` switches set to their default |
| `unknown` | `{ name, elements }[]`, in document order |

`cells` holds the stored values: full column names, no `null` cell (`EX-4`). A column default stays on the column and is not copied into elements. `cellValue` resolves a cell: the stored value, else the column default, else `undefined`.

Left out of the model: `metaData`, `status`, `hasFragments`, aspect order, key order and alias choice.

## Export

`exportCx2(model)` returns JSON text. `exportDocument(model)` returns the same document as a JSON value.

- Descriptor, then `metaData` with an `elementCount` per written aspect, the core aspects, unknown aspects, then `status` with `success: true` (`EX-1` advice).
- Full column names, no aliases, no `null` cells, defaults as column defaults.
- An empty part is not written: no `nodes` aspect without nodes, no `v` on an element without cells.
- `visualEditorProperties` is always written, because the model holds the three `ST-12` switches.

## The `--command` contract

`tools/import-run.mjs --command '<cmd> {in} {out}'` tests any importer through its exported text. `bin/cx2-import.ts` is a worked example:

| Outcome | Exit | `{out}` |
| --- | --- | --- |
| Input is valid core CX2 | `0` | The exported document |
| Input is not valid; each error goes to stderr | `1` | Not written |
| Bad usage | `2` | Not written |

The root `npm test` runs:

```bash
node tools/import-run.mjs --command 'node packages/importer/bin/cx2-import.ts {in} {out}'
```

The run reads both models with `tools/model.mjs`, not with this package. A misreading of `EX-4` shared by both would pass the run; the unit tests on inline documents are the second check.

## Layout

| File | Does |
| --- | --- |
| `src/model.ts` | The model types |
| `src/import.ts` | `importCx2`, `readModel`, `cellValue`, `CORE_ASPECTS`, `EDITOR_SWITCHES` |
| `src/export.ts` | `exportCx2`, `exportDocument` |
| `bin/cx2-import.ts` | CLI: `<in> <out>`, exit 0, 1 or 2 |
| `test/import.test.ts` | `EX-2` to `EX-5` on inline documents: aliases, `null` against absent, falsy defaults, absent editor switches, view settings, unknown aspects |
