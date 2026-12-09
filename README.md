# CX2 Specification

Unofficial draft specification (`0.1.0-draft`) of the **CX2 network file format**: normative rules, JSON Schema 2020-12, and 258 conformance cases. Not written or reviewed by the Cytoscape or NDEx teams.

- **Published CX2 page:** <https://cytoscape.org/cx/cx2/specification/cytoscape-exchange-format-specification-(version-2)/>
- **Licence:** MIT (spec, schema, conformance cases, and tools). Real-world files in `conformance/real/` keep their original terms (`2496d8c5-….cx2` is CC0 / WikiPathways).

---

## Repository layout

- `spec/`: the normative rules
  - `core.md`: core format rules (`NW-*`, `ST-*`, `FL-*`, `UA-1`, `EX-*`)
  - `core.schema.json`: JSON Schema (2020-12) for document structure
  - `core-decisions.md`: non-normative design decisions, departures from the published page, and open questions
  - `streamable.md`: streamable one-pass profile (`SD-1` to `SD-7`)
  - `extensions/`
    - `hcx.md`: HCX hierarchy extension (`HCX-1` to `HCX-8`)
    - `custom-graphics.md`: custom graphics extension (`CG-1` to `CG-5`)
- `conformance/`: test cases; every folder except `probes/` has a `manifest.json`
  - `manifest.schema.json`: JSON Schema (2020-12) every `manifest.json` matches
  - `core/`: 159 core cases
  - `streamable/`: 33 streamable cases
  - `extensions/`
    - `hcx/`: 21 HCX cases
    - `custom-graphics/`: 40 custom graphics cases
  - `real/`: 5 real-world tool exports (NDEx, Cytoscape Web, Desktop, HCX)
  - `probes/`: 8 unspec'd extension probes (no expected result)
- `evidence/`: Cytoscape Desktop test runs and fixtures cited by the appendices
- `tools/`: test runner (`ajv` is its one dependency) that checks every manifest against `manifest.schema.json` and the spec, and the importer conformance run (`import-run.mjs`)
  - `schema.mjs`: a second JSON Schema 2020-12 evaluator with no dependencies. `run.mjs` runs `core.schema.json` under both `ajv` and `schema.mjs` on every case, and fails when the two verdicts differ.
- `packages/`
  - `validator/`: example validator in TypeScript: every rule, no runtime dependencies, passes all 253 cases
  - `importer/`: example importer and exporter in TypeScript: the section 6 import model as plain JSON, a `cx2-import <in> <out>` CLI, passes the importer conformance run
- `VERSION`: specification version (distinct from a document's `CXVersion`)

---

## Run the conformance suite

```bash
npm install
npm test
```

CI: `.github/workflows/test.yml` runs `npm ci` and `npm test` at the root, then `npm test` in `packages/validator` and `packages/importer`, on Node 22 and 24, on every push and pull request to `main`.

Check a single file:

```bash
node tools/run.mjs <file.cx2>
```

`tools/` is a test harness for verifying the manifests, not a reference implementation. For an example implementation see [`packages/validator/`](packages/validator/) — `spec/core.md` and `spec/core.schema.json` are authoritative.

---

## Implementing a validator

1. Read [`spec/core.md`](spec/core.md) and apply [`spec/core.schema.json`](spec/core.schema.json). Its `$id` is `https://raw.githubusercontent.com/d2fong/cx2/main/spec/core.schema.json`; every `$ref` is local, so no fetch is needed. Run each `pattern` as an ECMA-262 regular expression (`core.md` `FL-6`).
2. Implement the programmatic checks listed under *"What the schema does not check"* in `spec/core.md`.
3. Run every case in `conformance/core/manifest.json` (read files as raw bytes — `ER7.cx2` is malformed JSON and `FL-8` cases test invalid UTF-8 / BOM).

**Conformance criteria:**
- `expect: "valid"` — validator MUST report no broken core rules.
- `expect: "invalid"` — validator MUST report the document invalid.
- Matching specific `rules` IDs is optional. A validator that reports rule IDs compares them as [Conformance manifests](#conformance-manifests) states.

---

## Conformance manifests

Every `manifest.json` matches [`conformance/manifest.schema.json`](conformance/manifest.schema.json). `npm test` checks each one against it, and checks that a spec page defines every rule ID a manifest names.

**Manifest keys:**

| Key | Value |
| --- | --- |
| `spec` | The specification version the cases were written for. |
| `page` | The specification page whose result `expect` holds: `core`, `streamable`, `hcx`, `custom-graphics` or `real`. |
| `ruleMatch` | How to read a rule list: `complete` or `any` (below). |
| `note` | Free text. Not normative. |
| `cases` | The cases, each an object with a `file` path relative to the manifest's folder. |

**`expect` values, per page:**

| `page` | Folder | Rules | `expect` values | Other case keys |
| --- | --- | --- | --- | --- |
| `core` | `conformance/core/` | `NW-*`, `ST-*`, `FL-*`, `UA-1` | `valid`, `invalid` | — |
| `streamable` | `conformance/streamable/` | `SD-*` | `streamable`, `not-streamable` | `core`: the core result, `valid` or `invalid` |
| `hcx` | `conformance/extensions/hcx/` | `HCX-*` | `valid`, `invalid`, `not-hcx` (no HCX rule applies) | — |
| `custom-graphics` | `conformance/extensions/custom-graphics/` | `CG-*` | `valid`, `invalid`, `none` (no custom graphics value) | — |
| `real` | `conformance/real/` | every page | no `expect`: one key per page | `source`, `core`, `hcx`, `hcxRules`, `customGraphics`, `streamable`, `streamableRules` |

- `expect` is the result of the manifest's page only. Every `hcx` and `custom-graphics` case is valid core CX2. A `streamable` case states its core result in `core`.
- A `streamable` path that starts with `../core/cases` reuses a core case.
- In `real`, an absent key is the page's passing or not-applicable result: `hcx` absent is `not-hcx`, `customGraphics` absent is `none`, `streamable` absent is `streamable`.
- In `real`, a core-invalid file is `not-streamable` (`streamable.md`: a streamable document meets `core.md`). It lists `streamableRules` only for the `SD-*` rules it also breaks.
- `conformance/probes/` has no manifest and no expected result.

**`rules` and `targets`:**

Every case with an `expect` has exactly one of the two lists. Both hold rule IDs of the manifest's page.

| Key | On a case whose `expect` is | Holds |
| --- | --- | --- |
| `rules` | `invalid`, `not-streamable` | Rules the file breaks. |
| `targets` | `valid`, `streamable`, `not-hcx`, `none` | Rules the file is written to pass: it sits at a boundary of each, or holds the content the rule reads. The file passes every other rule of the page too. |

`ruleMatch` states whether `rules` is complete:

| `ruleMatch` | Pages | Meaning of `rules` |
| --- | --- | --- |
| `complete` | `streamable`, `hcx`, `custom-graphics`, `real` | Every rule of the page the file breaks, and no other. A validator that reports rule IDs MUST report exactly this set for the page. |
| `any` | `core` | The file breaks at least one listed rule and may break others. A validator that reports rule IDs MUST report at least one listed rule. |

Core is `any` because one defect can break two core rules: a node without `id` breaks `NW-1` and fails the schema (`FL-6`). `hcxRules` and `streamableRules` in `real` are complete.

A validator that reports rule IDs MUST NOT report a rule a case lists in `targets`.

---

## Implementing an importer

1. Read [`spec/core.md`](spec/core.md) section 6: `EX-2` to `EX-5` and the import model.
2. Build a command that imports a CX2 file and exports it again: `<cmd> <in.cx2> <out.cx2>`, exit `0` on success.
3. Run `node tools/import-run.mjs --command '<cmd> {in} {out}'`.

The run takes every case whose core result is `valid`, from every manifest. A case fails when the importer refuses it (`EX-2`), when the export is invalid (`EX-1`), or when the export's model differs from the case's (`EX-5`). `tools/model.mjs` reads both models. The run cannot see drop reports, so a case with a reported drop (`EX-3`) fails; list those yourself. `npm test` runs it twice with [`packages/importer`](packages/importer/): in process, plus self-checks that the model comparison catches each loss `EX-3` and `EX-4` forbid, then through the package's CLI with `--command`. That CLI is a worked example of step 2.

---

## Not in this draft

- Extension specifications for `cyWebVisualStyles`, `tableVisualProperties`, and `cySubNetworks`.
- Reference implementations. `packages/validator` and `packages/importer` are examples, not references.
