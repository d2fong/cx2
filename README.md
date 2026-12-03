# CX2 spec

The CX2 network file format: rules, a JSON Schema and conformance cases.
Draft, version 0.1.0-draft. Unofficial: not written or reviewed by the Cytoscape or NDEx teams.
The published CX2 page is <https://cytoscape.org/cx/cx2/specification/cytoscape-exchange-format-specification-(version-2)/>.

## Contents

| Path | Holds |
| --- | --- |
| `spec/core.md` | The core rules. Normative. |
| `spec/core.schema.json` | The JSON shape (JSON Schema 2020-12). Normative. |
| `spec/core-decisions.md` | Rulings, differences from the published CX2 page, files checked, what is not verified. Adds no rule. |
| `spec/streamable.md` | The streamable rules: `status`, `metaData`, order, no fragments, positions. Draft, six rulings, none open. |
| `conformance/core/manifest.json` | One entry per core case: file, expected result, rules broken. |
| `conformance/core/cases/` | 140 CX2 files. |
| `spec/extensions/hcx.md` | The HCX extension. The model for an extension page. |
| `conformance/extensions/hcx/` | 20 HCX cases and their manifest. `expect` is `valid`, `invalid` or `not-hcx`. |
| `spec/extensions/custom-graphics.md` | The custom graphics extension: `properties` of charts, gradients and images. Draft, seven rulings, none open. |
| `conformance/extensions/custom-graphics/` | 40 cases and their manifest. `expect` is `valid`, `invalid` or `none`. |
| `conformance/streamable/` | 33 cases and their manifest: 21 files here, 12 core cases by path. `expect` is `streamable` or `not-streamable`. |
| `conformance/real/` | 5 files written by real tools (2 public NDEx networks, a Cytoscape Web export, a Cytoscape Desktop export, the published HCX example), with a manifest. |
| `conformance/probes/` | 8 probes for extensions with no page yet. No expected result. |
| `evidence/` | Two Cytoscape Desktop runs the custom graphics page cites, and 25 older fixtures the pages name. |
| `tools/` | The test tool. |
| `VERSION` | The spec version. Separate from a document's `CXVersion`. |

## Check the cases

```
npm install
npm test
```

`tools/` holds a small validator for the core and for each page, and a runner that
compares it with every manifest. It is a test tool, not a reference
implementation: the spec and the schema decide, not this code. `ajv` is its
one dependency, for the schema.

`node tools/run.mjs <file>` prints the result for one file.

## Build a validator

1. Read `spec/core.md`. It and the schema are the whole core.
2. Apply the schema. Then implement the rules the schema cannot state:
   `core.md`, "What the schema does not check".
3. Run every case in `conformance/core/manifest.json`.

## Conformance

A validator conforms when, for every case:

- `expect: "valid"`: it reports no core rule broken.
- `expect: "invalid"`: it reports the document invalid.

`rules` names the rule the case targets. A validator may report other rule
ids for the same file; matching ids is not required.

`core/cases/ER7.cx2` is not JSON a parser accepts, and the `FL-8` cases are not
UTF-8 or start with a byte order mark. Read each case as bytes.

## Licence

MIT, for the spec text, the schema, the cases and the tools. The files in
`conformance/real/` come from public sources named in their manifest and keep
their own terms. `2496d8c5-….cx2` is CC0 (WikiPathways).

## Not in this draft

- Extension pages for `cyWebVisualStyles`, `tableVisualProperties` and `cySubNetworks`.
- A stable `$id` URL for the schema.

- Implementations. `packages/` is reserved for them.

The draft was written beside a private TypeScript package named `cx2`. Its
validator matrix records what NDEx, Desktop and Cytoscape Web do with 139
probe files. Those probes are the cases here, under the same names.
