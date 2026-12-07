# Streamable Documents

Draft (`0.1.0-draft`, 2026-12-03). Unofficial — not reviewed by the Cytoscape or NDEx teams.

This specification defines the **streamable profile** for CX2 (section 7 of [`core.md`](core.md)), using rule prefix `SD-` and conformance cases in `conformance/streamable/`.

---

## 1. Purpose

A one-pass reader cannot look ahead: it needs column declarations before attribute values and a terminal marker confirming the writer finished. NDEx and Cytoscape Desktop read CX2 this way and reject valid core documents that omit these guarantees.

- **Independent property:** A document is valid or invalid under [`core.md`](core.md), and separately streamable or not streamable under this specification.
- **Reference:** Based on *Cytoscape Exchange Format Specification (Version 2)* (2025-07-22). Departures are listed in the Appendix.

---

## 2. Core exception

- [`core.md`](core.md) allows each aspect name to appear at most once (`FL-3`).
- This profile allows one exception: `metaData` MAY appear **twice** (`SD-2`). Nothing else in the core changes.
- A document with two `metaData` entries is invalid for a core-only validator.

---

## 3. Rules

A document is streamable if and only if it meets every rule below **and** meets [`core.md`](core.md) (evaluated without any second `metaData` entry).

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

**SD-1 — Terminal status aspect:**
- The last entry in the document MUST be `status`, holding exactly one element with `"success": true`.
- No other entry MAY be `status`.

| Key | Required | Type | Meaning |
| --- | --- | --- | --- |
| `success` | yes | `true` | Indicates the writer finished the document |
| `error` | no | `string` | Diagnostic message from the writer |

- A writer that fails part-way ends with `"success": false` and an `error`; that document is invalid (`FL-7`).
- A non-empty `error` with `"success": true` does not affect streamability. Validators report it as an `SD-1` diagnostic with severity `warning` ([`core.md`](core.md) section 1 "Diagnostics"). An empty `error` yields nothing.

**SD-2 — Metadata placement:**
- The document MUST contain one or two `metaData` entries:
  - First entry: **pre-metadata**. Exporters SHOULD place it immediately after the descriptor (though a single `metaData` entry MAY appear anywhere before `status`).
  - Second entry (optional): **post-metadata**, for writers that compute counts only at the end.
- When two `metaData` entries are present, ONLY `status` MAY follow the second.

**SD-3 — Metadata elements:**
- Each `metaData` element MUST name one aspect; within a single `metaData` entry, an aspect name MUST appear at most once:

| Key | Required | Type | Meaning |
| --- | --- | --- | --- |
| `name` | yes | non-empty `string` | Aspect name |
| `elementCount` | no | integer, `0` or more | Count of elements in that aspect |

- SD-3 applies to the first two `metaData` entries. A third entry breaks `SD-2`; its elements are not checked and state no counts.
- When both pre- and post-metadata name the same aspect, the post-metadata entry replaces the pre-metadata entry.
- Additional keys (such as CX1-era `version`, `idCounter`, `propertyCounter`, `consistencyGroup`) are valid.
- An aspect does not require a `metaData` entry; readers count what they read.

**SD-4 — Accurate element counts:**
- Every `elementCount` MUST equal the actual number of elements the document holds for that aspect (`0` if the aspect is absent).
- The actual number sums the arrays of every entry with that aspect name. A repeated aspect also breaks `SD-6`; the count still covers every entry.
- `metaData` is derived data: exporters MUST recount on every write.
- A `metaData` element without `elementCount` states no count and cannot violate this rule.

### Order

**SD-5 — Declarations before use:**
- `attributeDeclarations` MUST precede `networkAttributes`, `nodes`, and `edges` whenever those aspects use declared columns.
- An aspect uses declared columns when one of its elements has a key that names a declared column of its table:
  - `networkAttributes`: a key of the element names a column declared under `networkAttributes`.
  - `nodes`, `edges`: a key of the element's `v` names a column declared under that aspect, or that column's alias `a`.
- A key that names no declared column does not count; core rules cover it. A document without `attributeDeclarations` cannot break this rule.
- No other ordering is required (`edges` MAY precede `nodes`; bypasses MAY precede their target elements).
- **Exporter advice:** SHOULD write aspects in standard order: descriptor, `metaData`, `attributeDeclarations`, `networkAttributes`, `nodes`, `edges`, `visualProperties`, `nodeBypasses`, `edgeBypasses`, `visualEditorProperties`, other aspects, `status`.

### Fragments

**SD-6 — No fragments:**
- No aspect other than `metaData` MAY appear more than once.
- `hasFragments` in the descriptor MUST be `false` or absent.

### Positions

**SD-7 — Consistent node coordinates:**
- Either every node MUST have `x` and `y`, or no node MAY have them (narrowing core rule `NW-13`).
- `z` is not constrained across nodes.
- **Exporter advice:** Avoid fabricating `0, 0` coordinates for unpositioned nodes solely to satisfy this rule, as it destroys the distinction between positioned and unpositioned nodes.

---

## 4. What a core-only tool sees

- `metaData` and `status` are optional in core (`FL-7` still checks `status.success`).
- A second `metaData` entry breaks `FL-3`; a core-only validator reports the document invalid.
- A valid non-streamable document still loads in any tool that buffers the full file before parsing.

---

## Appendix: Reader behavior, decisions, and evidence

### What each reader does

| Case | NDEx | Desktop | Cytoscape Web | Rule |
| --- | --- | --- | --- | --- |
| No `status` | Rejects | Rejects | Rejects | `SD-1` |
| `status` with 0 or 2 elements | Rejects | Rejects | Not probed | `SD-1` |
| Entry after `status` | Rejects | Rejects | Warns | `SD-1` |
| No `metaData` | Writes its own | Ignores `metaData` | Rejects | `SD-2` |
| Third `metaData` | Rejects | Rejects | Reads first | `SD-2` |
| Data aspect after second `metaData` | Rejects | Rejects | Not probed | `SD-2` |
| `metaData` between two data aspects | Reads it | Reads it | Reads it | — |
| `metaData` element missing `name` | `NullPointerException` | Ignores | Warns | `SD-3` |
| Wrong `elementCount` | Rejects | Ignores | Ignores | `SD-4` |
| `elementCount > 0` for absent aspect | Rejects | Ignores | Warns | `SD-4` |
| `elementCount` `0` or omitted for absent aspect | Removes entry | Ignores | Warns | — |
| Mixed positioned/unpositioned nodes | Rejects | Places missing at `0, 0` | Not probed | `SD-7` |
| `attributeDeclarations` after `nodes` | Rejects | `NullPointerException` | Not probed | `SD-5` |
| Fragmented `nodes` or `edges` | Reads all | Reads all | Reads first only (probe rejected) | `SD-6` |
| Fragmented `attributeDeclarations` / `visualProperties` | Not read in source | Keeps last only | Reads first only | `SD-6` |
| `hasFragments` | Ignores | Ignores | Validator ignores | `SD-6` |

Sources: `CXReader.java:163-302` (`ndex-object-model` 2.5.7 & 3.0.6), `CX2NetworkLoader.java:363-414,477-483` (`ndex-rest`; also stores non-empty `status.error` as a warning at `:369-370`), `Cx2Importer.java:189-207,280` (`cx-support` 2.8.4), `validator.ts:7-160` (Cytoscape Web), and Desktop 3.10.3 run (`N4`).

### Differences from the published page

| # | Published page | This specification | Rationale |
| --- | --- | --- | --- |
| 1 | Missing `status` treated as I/O error | Valid core, not streamable (`SD-1`) | Core ruling `Q10`; all three tools reject it. |
| 2 | `metaData` optional | Required for streamable (`SD-2`) | Cytoscape Web rejects without it (`validator.ts`). |
| 3 | Pre/post `metaData` sections | 1 or 2 entries; only `status` follows the second | Matches `CXReader`; single mid-file entry accepted everywhere. |
| 4 | `elementCount` for integrity checks | Wrong count is not streamable (`SD-4`) | NDEx rejects mismatch on upload. |
| 5 | All aspects after `attributeDeclarations` | Only aspects using columns (`SD-5`) | Style and unknown aspects need no declarations. |
| 6 | Fragments allowed under `hasFragments: true` | No fragments; `hasFragments` must not be `true` (`SD-6`) | Ruling `S-Q1`; Cytoscape Web drops fragments after the first; unused in real files. |
| 7 | `hasFragments: true` without fragments allowed | Not streamable (`SD-6`) | Flag declares a forbidden feature. |
| 8 | `metaData` has only `name` and `elementCount` | Additional keys valid | NDEx files carry four legacy CX1 keys. |
| 9 | All-or-none `x`, `y`, and `z` | All-or-none `x` and `y` in streamable (`SD-7`); per-node in core; `z` per-node | Ruling `S-Q6`; unpositioned is a real state. |

### Decisions (2026-12-03)

| # | Question | Ruling |
| --- | --- | --- |
| `S-Q1` | Are fragments part of this page? | No (`SD-6`). |
| `S-Q2` | Is `metaData` required? | Yes for streamable (`SD-2`), optional in core. |
| `S-Q3` | Is a wrong `elementCount` not streamable? | Yes (`SD-4`). |
| `S-Q4` | Is a single `metaData` between data aspects streamable? | Yes (`SD-2`); exporters SHOULD place it after the descriptor. |
| `S-Q5` | Do fragments stay out of core? | Yes (`FL-3`). |
| `S-Q6` | Must every node have a position when one does? | Yes for `x` and `y` in streamable (`SD-7`); per-node in core (`NW-13`). |

### Decisions (2026-12-07, D-230, not yet reviewed)

| # | Question | Ruling |
| --- | --- | --- |
| `S-Q7` | Is a non-empty `status.error` with `success: true` a warning or nothing? | A warning; streamability is unaffected (`SD-1`). Matches `CX2NetworkLoader.java:369-370`. |
| `S-Q8` | Are a third `metaData` entry's elements checked? | No; the third entry breaks `SD-2` only (`SD-3`). |
| `S-Q9` | What is the actual count when an aspect repeats? | The sum over every entry with that name (`SD-4`). |
| `S-Q10` | When does an aspect use declared columns? | When an element key names a declared column or alias (`SD-5`). |

### Real files checked & unverified items

- **11 real files** (`conformance/real/` + 6 NDEx networks): 10 streamable; `cfb7d52e-a2f2-11ed-9a1f-005056ae23aa.cx2` fails `SD-4` (`metaData` declares 121 `nodeBypasses` with no aspect present). Across 52 files total, none use `hasFragments: true`, fragments, or post-metadata.
- **Not verified:** Fragmented documents were read from source, not executed in NDEx/Desktop; NDEx upload of its own `cfb7d52e-…` was not run (`CX2NetworkLoader.java:391-393`); `CXWriter` callers for `hasFragments` were not audited; Desktop's 400-char leading-text filter is documented in core Appendix A only.
