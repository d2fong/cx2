# Streamable documents

Draft, 2026-12-03. Not reviewed. "Decided" lists Dylan's rulings. "Open"
lists the questions with none yet; a rule they touch is a proposal.

This page replaces the stub in [`core.md`](core.md) section 7. Its rules
have the prefix `SD-`. Its cases are in `conformance/streamable`.

## 1. Purpose

A reader that works in one pass cannot look ahead. It needs the type of a
column before the first value, and it needs to know that the writer finished.
NDEx and Cytoscape Desktop read this way. Both reject a document the core
calls valid when it lacks what this page requires.

Streamable is a separate property. A document is valid or not (core), and
separately streamable or not (this page).

The published source is "Cytoscape Exchange Format Specification (Version
2)", 2025-07-22,
<https://cytoscape.org/cx/cx2/specification/cytoscape-exchange-format-specification-(version-2)/>.
"Differences from the published page" lists where this page departs from it.

## 2. What the page changes in the core

The core lets each aspect name appear once (FL-3). This page allows one
exception: `metaData` may appear twice (SD-2). Nothing else in the core
changes.

A document with two `metaData` entries is invalid for a validator that
knows the core alone.

## 3. Rules

A document is streamable when it meets every rule here and the core rules,
read without the second `metaData` entry.

### Layout

```json
[
  { "CXVersion": "2.0", "hasFragments": false },
  { "metaData": [{ "name": "nodes", "elementCount": 2 }] },
  { "attributeDeclarations": [{ "nodes": { "name": { "d": "string" } } }] },
  { "nodes": [{ "id": 1, "v": { "name": "a" } }, { "id": 2 }] },
  { "status": [{ "success": true }] }
]
```

**SD-1.** The last entry is `status`. It holds exactly one element, with
`success: true`. No other entry is `status`.

| Key | Required | Type | Holds |
| --- | --- | --- | --- |
| `success` | yes | `true` | The writer finished the document |
| `error` | no | string | A message. With `success: true` it is a warning. |

- A writer that fails part-way ends with `success: false` and an `error`. That document is invalid (FL-7).
- NDEx stores a non-empty `error` as a warning on the network (`CX2NetworkLoader.java:369-370`). Desktop does not read it.

**SD-2.** The document has one or two `metaData` entries. When it has two,
only `status` follows the second.

- The first entry is pre-metadata. A second entry is post-metadata.
- An exporter SHOULD write pre-metadata as the entry directly after the descriptor. Every file checked has it there.
- Post-metadata is for a writer that learns its counts only at the end.
- A single `metaData` entry may stand anywhere before `status`. No reader rejects it (S-Q4).

**SD-3.** Each `metaData` element names one aspect.

| Key | Required | Type | Holds |
| --- | --- | --- | --- |
| `name` | yes | string, not empty | The aspect name |
| `elementCount` | no | whole number, 0 or more | The count of the aspect's elements |

- One `metaData` entry names an aspect at most once.
- When both entries name an aspect, the post-metadata element replaces the other.
- Any other key is valid. NDEx files carry `version`, `idCounter`, `propertyCounter` and `consistencyGroup` from CX1.
- An aspect needs no element. A reader counts what it reads.

**SD-4.** An `elementCount` equals the number of elements the document
holds for that aspect. An aspect that is absent has 0.

- `metaData` is derived data. An exporter MUST recount on every write.
- An element with no `elementCount` states no count and cannot break this rule.

### Order

**SD-5.** A column's declaration precedes the first node, edge or network
attribute element that uses the column.

- `attributeDeclarations` precedes `networkAttributes`, `nodes` and `edges`.
- No other order is required. `edges` may precede `nodes`. A bypass may precede its element.
- An exporter SHOULD write this order: descriptor, `metaData`, `attributeDeclarations`, `networkAttributes`, `nodes`, `edges`, `visualProperties`, `nodeBypasses`, `edgeBypasses`, `visualEditorProperties`, other aspects, `status`. Every file checked has it.

### Fragments

A fragment is one of several entries that carry the same aspect name. The
published page allows them under `hasFragments: true`. This page does not.

**SD-6.** No aspect other than `metaData` repeats. `hasFragments` is
`false` or absent.

- Cytoscape Web reads the first entry of an aspect and drops the rest.
- Desktop keeps the last `attributeDeclarations` or `visualProperties` entry and drops the rest.
- No file checked has a fragment, and no writer of fragments was found.

### Positions

**SD-7.** When one node has `x` and `y`, every node has them.

- The core lets each node have a position or none (NW-13). This rule narrows it.
- NDEx rejects a node without `x` that follows a node with `x` (`CX2NetworkLoader.java:477-483`). From source.
- Desktop loads a node without a position at 0,0 and exports `x` 0 and `y` 0 for it. Run in Desktop 3.10.3 (case `N4`).
- An exporter that gives an unplaced node coordinates to meet this rule loses the fact that the node was unplaced.
- `z` is not covered. No tool read compares `z` across nodes.

## 4. What a tool that does not know this page sees

- `metaData` and `status` are aspects the core names and does not require. The core reads `status` for one rule (FL-7).
- A second `metaData` entry breaks FL-3. The tool reports the document invalid.
- A document that is valid and not streamable still loads in a tool that reads the whole file first.

## What each reader does

| Case | NDEx | Desktop | Cytoscape Web | Rule |
| --- | --- | --- | --- | --- |
| No `status` | Rejects | Rejects | Rejects | SD-1 |
| `status` with no element or two | Rejects | Rejects | Not probed | SD-1 |
| An entry after `status` | Rejects | Rejects | Warns | SD-1 |
| No `metaData` | Writes its own | Does not read `metaData` | Rejects | SD-2 |
| A third `metaData` | Rejects | Rejects | Reads the first | SD-2 |
| A data aspect after the second `metaData` | Rejects | Rejects | Not probed | SD-2 |
| A `metaData` between two data aspects | Reads it | Reads it | Reads it | — |
| A `metaData` element with no `name` | NullPointerException | Does not read it | Warns | SD-3 |
| `elementCount` differs from the elements read | Rejects | Does not read it | Does not read it | SD-4 |
| `elementCount` above 0 for an absent aspect | Rejects | Does not read it | Warns | SD-4 |
| `elementCount` 0 or none for an absent aspect | Removes the element | Does not read it | Warns | — |
| Some nodes with a position, some without | Rejects | Places the others at 0,0 | Not probed | SD-7 |
| `attributeDeclarations` after `nodes` | Rejects | NullPointerException | Not probed | SD-5 |
| Fragments of `nodes` or `edges` | Reads them | Reads them | Reads the first only; the probe was rejected | SD-6 |
| Fragments of `attributeDeclarations` | Not read in source | Keeps the last only | Reads the first only | SD-6 |
| Fragments of `visualProperties` | Not read in source | Keeps the last only | Reads the first only | SD-6 |
| `hasFragments` | Does not read it | Does not read it | Its validator does not read it | SD-6 |

Sources: `CXReader.java:163-302` (ndex-object-model 2.5.7 and 3.0.6),
`CX2NetworkLoader.java:363-414` (ndex-rest), `Cx2Importer.java:189-207,280`
(cx-support 2.8.4), `validator.ts:7-160` (Cytoscape Web), and the cases
named in `core-decisions.md`, "Case to rule".

## Differences from the published page

| # | Published page | This page | Why |
| --- | --- | --- | --- |
| 1 | "consumers SHOULD treat a missing status as an I/O error" | A document without `status` is valid and not streamable | Core ruling Q10. All three tools reject it. |
| 2 | `metaData` is optional | Required for a streamable document (SD-2) | Cytoscape Web rejects a document without it (`validator.ts`, `validateCx2Metadata`). |
| 3 | `metaData` "in either pre or post metadata sections" | One or two entries; only `status` follows a second. A single entry may stand anywhere. | NDEx and Desktop reject a third, and any data aspect after the second. No reader rejects a single entry in the middle. |
| 4 | `elementCount` is "for data integrity checks" | A wrong count is not streamable (SD-4) | NDEx rejects it. |
| 5 | "All aspect data blocks MUST appear after the attributeDeclarations block" | Only the aspects that use columns (SD-5) | A style or an unknown aspect needs no declaration. |
| 6 | An aspect may be split into fragments when `hasFragments` is `true` | No aspect repeats, and `hasFragments` is not `true` (SD-6) | Ruling S-Q1. Cytoscape Web reads the first entry only and loses the rest. No file uses fragments. |
| 7 | `hasFragments: true` with no repeated aspect is allowed | Not streamable (SD-6) | The key announces what this page forbids. |
| 8 | A `metaData` element has `name` and `elementCount` | Other keys are valid | NDEx files carry four more. |
| 9 | When one node has `x` and `y`, every node has them. The same for `z`. | The same for `x` and `y`, as a streamable rule (SD-7). The core allows a position per node. `z` is per node. | Ruling S-Q6. A node with no position is a real state. NDEx's check is a one-pass check. |

## Open

None.

## Decided

| # | Question | Ruling (Dylan, 2026-12-03) |
| --- | --- | --- |
| S-Q1 | Are fragments part of this page? | No. A repeated aspect is not streamable, and `hasFragments` is `false` or absent (SD-6). The reading that `hasFragments: true` alone is not streamable is the agent's. |
| S-Q2 | Is `metaData` required? | Yes, for a streamable document (SD-2). Cytoscape Web rejects a document without it. The core keeps it optional. |
| S-Q3 | Is a wrong `elementCount` not streamable? | Yes (SD-4). NDEx rejects it on upload. The NDEx file `cfb7d52e-…` stays not streamable. |
| S-Q4 | Is a `metaData` entry between two data aspects not streamable? | No, it is streamable. SD-2 keeps what `CXReader` enforces: one or two entries, and only `status` after the second. An exporter SHOULD write it directly after the descriptor. |
| S-Q6 | Must every node have a position when one does? | In a streamable document, yes, for `x` and `y` (SD-7). The core stays per node (NW-13). `z` is not covered. |
| S-Q5 | Do fragments stay out of the core? | Settled by S-Q1: no page defines them. A repeated aspect breaks FL-3. |

## Real files checked

The 5 files of `conformance/real` and the 6 NDEx networks listed in `core-decisions.md`, "Real files this draft makes invalid". Every file has pre-metadata, no
post-metadata, `hasFragments: false`, declarations before use, and a last
`status` with one element.

| File | Result |
| --- | --- |
| `cfb7d52e-a2f2-11ed-9a1f-005056ae23aa.cx2` | Not streamable (SD-4). `metaData` declares 121 `nodeBypasses` elements. The document has no `nodeBypasses` aspect. NDEx served the same file on 2026-12-03. |
| The other 10 (4 here, 6 not in this repo) | Streamable |

Across 52 files (`conformance/real`, `evidence/fixtures` and further fixtures of the `cx2` TypeScript package): no file has
`hasFragments: true`, a repeated aspect or post-metadata.

## Not verified

- No fragmented document was run in NDEx or Desktop. The table comes from source.
- Whether NDEx would reject its own file `cfb7d52e-…` on upload, as `CX2NetworkLoader.java:391-393` reads.
- Whether any tool writes fragments. `CXWriter` in ndex-object-model has a `hasFragments` option; its callers were not read.
- Desktop's file filter reads the first 400 characters and needs `CXVersion` first (core, appendix A). This page adds no rule for it.
- A descriptor without `hasFragments`. This page reads it as `false`.
