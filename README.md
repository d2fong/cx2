# CX2 Specification

Unofficial draft specification (`0.1.0-draft`) of the **CX2 network file format**: normative rules, JSON Schema 2020-12, and 238 conformance cases. Not written or reviewed by the Cytoscape or NDEx teams.

- **Published CX2 page:** <https://cytoscape.org/cx/cx2/specification/cytoscape-exchange-format-specification-(version-2)/>
- **Licence:** MIT (spec, schema, conformance cases, and tools). Real-world files in `conformance/real/` keep their original terms (`2496d8c5-….cx2` is CC0 / WikiPathways).

---

## Repository layout

| Path | Contents |
| --- | --- |
| `spec/core.md` | Normative core format rules (`NW-*`, `ST-*`, `FL-*`, `UA-1`, `EX-*`) |
| `spec/core.schema.json` | Normative JSON Schema (2020-12) for document structure |
| `spec/core-decisions.md` | Non-normative design decisions, departures from published page, and open questions |
| `spec/streamable.md` | Streamable one-pass profile (`SD-1` to `SD-7`) |
| `spec/extensions/hcx.md` | HCX hierarchy extension (`HCX-1` to `HCX-8`) |
| `spec/extensions/custom-graphics.md` | Custom graphics extension (`CG-1` to `CG-5`) |
| `conformance/core/` | 140 core test cases + `manifest.json` |
| `conformance/streamable/` | 33 streamable test cases + `manifest.json` |
| `conformance/extensions/hcx/` | 20 HCX test cases + `manifest.json` |
| `conformance/extensions/custom-graphics/` | 40 custom graphics test cases + `manifest.json` |
| `conformance/real/` | 5 real-world tool exports (NDEx, Cytoscape Web, Desktop, HCX) |
| `conformance/probes/` | 8 unspec'd extension probes (no expected result) |
| `evidence/` | Cytoscape Desktop test runs and fixtures cited by the appendices |
| `tools/` | Test runner (`ajv` only) verifying all manifests against the spec |
| `packages/validator/` | Example validator in TypeScript: every rule, no runtime dependencies, passes all 233 cases |
| `VERSION` | Specification version (distinct from a document's `CXVersion`) |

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

## Not in this draft

- Extension specifications for `cyWebVisualStyles`, `tableVisualProperties`, and `cySubNetworks`.
- A stable `$id` URL for `core.schema.json`.
- Reference implementations (`packages/` is reserved for them).
