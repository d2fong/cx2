# cx2-validator

Example validator for the CX2 spec in this repository. It shows one way to implement every rule in `spec/`: core, streamable, HCX and custom graphics.

- TypeScript, no runtime dependencies. Node 22.18 or later runs the `.ts` files directly.
- Passes all 233 cases in `conformance/` (140 core, 33 streamable, 20 HCX, 40 custom graphics).
- Not normative. Where it and `spec/` disagree, `spec/` wins.
- Copied from `src/spec/` of cw/cx2, a private TypeScript package for CX2 documents. Its importer (`importSpec`) stays there, because it builds that package's document model.

## Use

```bash
cd packages/validator
npm test                                   # schema check is current, then every conformance case
node bin/cx2-validate.ts file.cx2          # print verdict and diagnostics
node bin/cx2-validate.ts --streamable --json file.cx2
```

```ts
import { readFileSync } from 'node:fs'
import { validateSpec } from './src/index.ts'

const result = validateSpec(readFileSync('network.cx2'), { profile: 'core' })
result.valid           // no diagnostic with severity 'error'
result.diagnostics     // { rule, severity, path, message }[]; path is a JSON Pointer
result.hcx             // 'valid' | 'invalid' | 'not-hcx'
result.customGraphics  // 'valid' | 'invalid' | 'none'
```

`validateSpec` takes bytes, not a string: FL-8 (UTF-8, no BOM) and FL-6 (no repeated keys) are checked on the raw input.

## Layout

| File | Does |
| --- | --- |
| `src/read.ts` | `readSpec`: decode, parse, FL-1, FL-6, FL-8 (with lone surrogate escapes), FL-10 |
| `src/colons.ts` | FL-6 fast path: counts object keys in the bytes (WebAssembly SIMD, JS fallback) and runs the full repeated-key scan only on a mismatch |
| `src/schema.gen.ts` | Generated checker for `spec/core.schema.json`. Each error carries the rule id its schema names |
| `src/validate.ts` | `validateSpec`: the schema, then the checks core.md lists under "What the schema does not check" |
| `src/streamable.ts` | SD-1 to SD-7, for `profile: 'streamable'` |
| `src/hcx.ts` | HCX-1 to HCX-8 |
| `src/custom-graphics.ts` | CG-1 to CG-5 |
| `src/rules.ts` | `SPEC_RULES`: id, page, section, title and text of every rule |
| `scripts/gen-schema.mjs` | Writes `src/schema.gen.ts` from `spec/core.schema.json`; `--check` fails when stale |
| `test/conformance.test.ts` | Every manifest case, compared with its `expect`, `rules` and `targets`, as the manifest's `ruleMatch` reads them |
| `bin/cx2-validate.ts` | CLI. Exit 0 valid, 1 invalid, 2 bad usage |

## Design

- The schema checker is generated code, not a schema engine at run time. One function per subschema; identical subschemas share one.
- Error paths are built only when a check fails, so a valid document pays no path cost.
- Only diagnostics with severity `error` make a document invalid.
- HCX and custom graphics results are reported apart from `valid`: a document can be valid core CX2 with an invalid HCX hierarchy.
