# CX2 Specification

Unofficial draft specification (`0.1.0-draft`) of the **CX2 network file format**: normative rules, JSON Schema 2020-12, and 238 conformance cases. Not written or reviewed by the Cytoscape or NDEx teams.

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
  - `core/`: 140 core cases
  - `streamable/`: 33 streamable cases
  - `extensions/`
    - `hcx/`: 20 HCX cases
    - `custom-graphics/`: 40 custom graphics cases
  - `real/`: 5 real-world tool exports (NDEx, Cytoscape Web, Desktop, HCX)
  - `probes/`: 8 unspec'd extension probes (no expected result)
- `evidence/`: Cytoscape Desktop test runs and fixtures cited by the appendices
- `tools/`: test runner (`ajv` only) that checks every manifest against the spec, and the importer conformance run (`import-run.mjs`)
- `packages/`
  - `validator/`: example validator in TypeScript: every rule, no runtime dependencies, passes all 233 cases
- `VERSION`: specification version (distinct from a document's `CXVersion`)

---

## Run the conformance suite

```bash
npm install
npm test
```

Check a single file:

```bash
node tools/run.mjs <file.cx2>
```

`tools/` is a test harness for verifying the manifests, not a reference implementation. For an example implementation see [`packages/validator/`](packages/validator/) — `spec/core.md` and `spec/core.schema.json` are authoritative.

---

## Implementing a validator

1. Read [`spec/core.md`](spec/core.md) and apply [`spec/core.schema.json`](spec/core.schema.json).
2. Implement the programmatic checks listed under *"What the schema does not check"* in `spec/core.md`.
3. Run every case in `conformance/core/manifest.json` (read files as raw bytes — `ER7.cx2` is malformed JSON and `FL-8` cases test invalid UTF-8 / BOM).

**Conformance criteria:**
- `expect: "valid"` — validator MUST report no broken core rules.
- `expect: "invalid"` — validator MUST report the document invalid.
- Matching specific `rules` IDs is optional.

---

## Implementing an importer

1. Read [`spec/core.md`](spec/core.md) section 6: `EX-2` to `EX-5` and the import model.
2. Build a command that imports a CX2 file and exports it again: `<cmd> <in.cx2> <out.cx2>`, exit `0` on success.
3. Run `node tools/import-run.mjs --command '<cmd> {in} {out}'`.

The run takes every case whose core result is `valid`, from every manifest. A case fails when the importer refuses it (`EX-2`), when the export is invalid (`EX-1`), or when the export's model differs from the case's (`EX-5`). `tools/model.mjs` reads both models. The run cannot see drop reports, so a case with a reported drop (`EX-3`) fails; list those yourself. `npm test` runs it with the reference round trip in `tools/roundtrip.mjs`, plus self-checks that the model comparison catches each loss `EX-3` and `EX-4` forbid.

---

## Not in this draft

- Extension specifications for `cyWebVisualStyles`, `tableVisualProperties`, and `cySubNetworks`.
- A stable `$id` URL for `core.schema.json`.
- Reference implementations (`packages/` is reserved for them).
