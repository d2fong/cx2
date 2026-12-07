# HCX Extension

Draft (`0.1.0-draft`, 2026-12-03). Unofficial — not reviewed by the Cytoscape or NDEx teams.

This specification defines the **HCX (Hierarchical Network) extension** for CX2 (section 8 of [`core.md`](core.md)), using rule prefix `HCX-` and conformance cases in `conformance/extensions/hcx/`.

---

## 1. Purpose

HCX represents a **hierarchy network** in which each node stands for a group of nodes in a separate **interaction network**. Cytoscape Web is the active reader.

- **Reference:** Based on *Hierarchical Network Schema for CX2 (HCX) (Version 0.1)* (2024-02-23). Where the published document and Cytoscape Web disagree, this specification follows Cytoscape Web (departures listed in the Appendix).

---

## 2. Declaration

**HCX-1 — Extension trigger:**
- A document is an HCX document if and only if its network attribute `ndexSchema` is the string `"hierarchy_v0.1"`.
- No rule in this specification applies to any other document.
- `ndexSchema` is read from the first element of the first `networkAttributes` entry.
- **Validator advice:** SHOULD report stray `HCX::` column names in a non-HCX document as an informational note (not an error).
- The note is not a validity result: one diagnostic with severity `info` per `HCX::` column declared in the network, node or edge table, and the HCX result stays `not-hcx`.

---

## 3. Rules

Breaking a rule below makes a document **invalid HCX**; core CX2 validity is evaluated and reported separately (the `hcx` result, [`core.md`](../core.md) section 8 "Reporting an extension result"). A validator that implements HCX runs these rules on every document; `HCX-1` decides whether they apply. All columns are matched by **declared name** (not alias), and a node's value is its `v` entry or its column default.

### Network attributes

| Name | Type | Required | Meaning |
| --- | --- | --- | --- |
| `ndexSchema` | `string` | yes | `"hierarchy_v0.1"` |
| `HCX::modelFileCount` | `integer` or `long` | yes | Total files in the hierarchy, including itself |
| `HCX::interactionNetworkUUID` | `string` | yes | Identifier of the interaction network |
| `HCX::interactionNetworkHost` | `string` | no | Host server (e.g., `www.ndexbio.org`) |

**HCX-2 — Model file count:**
- `HCX::modelFileCount` MUST be present, declared `integer` or `long`, and have a value of `2` or more.
- Exporters MUST write an integer.
- **Importer advice:** SHOULD accept a digits-only string (e.g., `"2"`) with a warning; the document remains invalid HCX.
- The importer advice changes no validator result: a validator reports a string value as an `HCX-2` error.

**HCX-3 — Interaction network link:**
- `HCX::interactionNetworkUUID` MUST be present on the network and declared `string`.

### Hierarchy structure

**HCX-4 — Single root and edge direction:**
- Edges run from **parent** (`s`) to **child** (`t`).
- Exactly one node MUST have zero incoming edges; that node is the **root**.
- A node MAY have multiple parents (DAGs are valid).

**HCX-5 — Root flag (`HCX::isRoot`):**
- `HCX::isRoot` is optional.
- When present on a node, it MUST be a `boolean`:
  - MUST NOT be `true` on any non-root node.
  - MUST NOT be `false` on the root node.
- With no single root (`HCX-4` broken), `true` breaks this rule only on a node with an incoming edge, and `false` is not checked.
- **Exporter advice:** SHOULD write `HCX::isRoot` on every node.

### Node columns

**HCX-6 — Node column types:**
- When declared, each HCX node column MUST use the type below:

| Name | Required type | Meaning |
| --- | --- | --- |
| `HCX::isRoot` | `boolean` | Whether the node is the root |
| `HCX::members` | `list_of_integer` or `list_of_long` | Node IDs in the interaction network |
| `HCX::memberNames` | `list_of_string` | Node names in the interaction network |
| `HCX::interactionNetworkUUID` | `string` | Per-node interaction network override |

**HCX-7 — Member columns required:**
- Node declarations MUST include `HCX::members` or `HCX::memberNames` (or both).
- Every node MUST have a value in each declared member column (`[]` is a valid value).
- A `null` member value is no value (`NW-7`), so it breaks this rule unless the column default supplies one.
- When a node has both columns, readers use `HCX::members`.

**HCX-8 — Unique members per node:**
- Within any single node, `HCX::members` MUST NOT repeat an ID and `HCX::memberNames` MUST NOT repeat a name.
- A validator reports one diagnostic per node and column, at the first repeat.

---

## 4. What a core-only tool sees

- `ndexSchema` and `HCX::*` columns are ordinary attributes governed only by core rules.
- The hierarchy renders as a normal network.
- A core-only tool preserves all HCX columns unchanged on export.

---

## Appendix: Legacy items, differences, and evidence

### Published items with no active reader

Cytoscape Web does not read these items (HiView is retired). In core they remain ordinary columns or unknown aspects (`UA-1`):

| Item | Published meaning |
| --- | --- |
| Single-file form (`HCX::modelFileCount: 1` + `interactionNetwork::` aspects) | Embeds interaction network in the same file (invalid HCX under `HCX-2`, `HCX-3`) |
| `HCX::interactionNetworkName`, `HCX::interactionNetworkURL` | Link by filename or URL |
| `HCX::memberEdges` | Edge IDs in the interaction network |
| `HCX::memberQuery` | JSON query on the interaction network |
| `otherVisualProperties`, `circlePackingLayouts`, `circlePackingStyles` | Retired HiView styles and layouts |

### Differences from the published page

| # | Published page | This specification | Rationale |
| --- | --- | --- | --- |
| 1 | Single-file and multi-file forms | Multi-file only (`HCX-2`) | Cytoscape Web has no single-file code; unused in real files. |
| 2 | Link by UUID, name, or URL (network or per-node) | Network `HCX::interactionNetworkUUID` required (`HCX-3`) | Cytoscape Web `isHCX` checks this attribute alone (`hierarchyUtil.ts:71`). |
| 3 | `HCX::interactionNetworkHost` omitted | Defined, optional | Read by Cytoscape Web; present in the published example file. |
| 4 | Every node should have `HCX::isRoot` | Optional; root derived from edges (`HCX-4`, `HCX-5`) | Cytoscape Web ignores `HCX::isRoot` and finds the unique zero-in-degree node (`DataBuilderUtil.ts:54`). |
| 5 | Edge direction unspecified | Parent (`s`) to child (`t`) (`HCX-4`) | Required for Cytoscape Web root detection. |
| 6 | Member columns optional | Required on every node (`HCX-7`) | Cytoscape Web validator rejects hierarchies without them. |
| 7 | Unique `HCX::memberNames` only | Unique `HCX::members` and `HCX::memberNames` (`HCX-8`) | Consistent rule for both member lists. |
| 8 | "Should" throughout | Explicit valid/invalid rules | Validators need binary conformance. |

### Decisions (2026-12-03)

| # | Question | Ruling |
| --- | --- | --- |
| `H-Q1` | Do `HCX::` attributes without `ndexSchema: "hierarchy_v0.1"` trigger HCX? | No (`HCX-1`); stray `HCX::` names produce a note only. |
| `H-Q2` | Must `HCX::modelFileCount` be an integer? | Yes (`HCX-2`); importers SHOULD coerce digits-only strings with a warning. |
| `H-Q3` | Must every node have `HCX::isRoot`? | No; root comes from edges (`HCX-4`), `HCX::isRoot` is optional and must agree (`HCX-5`). |
| `H-Q4` | Is a repeated member invalid? | Yes, in both member columns (`HCX-8`). |
| `H-Q5` | How does a hierarchy link to its interaction network? | Network `HCX::interactionNetworkUUID` (`HCX-3`); single-file/name/URL links excluded. |
| `H-Q6` | Define `HCX::interactionNetworkHost` and HiView aspects? | Host: yes (optional). HiView aspects: no (retired). |
| `H-Q7` | Must a hierarchy have a member column? | Yes, with a value on every node (`HCX-7`). |
| — | Reference reader | Cytoscape Web alone. |

### Readings from the cw/cx2 validator (2026-12-07)

cw/cx2 decisions D-231 and D-232 chose these readings where the page was open. They are now stated in the rules above. Not yet reviewed by the spec owner.

| # | Question | Reading |
| --- | --- | --- |
| `H-R1` | How is the HCX result reported, and does HCX run without being asked? | Its own `hcx` result (`valid`, `invalid`, `not-hcx`), apart from core; runs on every document ([`core.md`](../core.md) section 8). |
| `H-R2` | Severity of the stray-name note; which `networkAttributes` element holds `ndexSchema`? | `info`, one per declared `HCX::` column (`HCX-1`); the first element of the first entry. |
| `H-R3` | Does the digits-only string advice change a validator result? | No: still an `HCX-2` error. |
| `H-R4` | `HCX::isRoot` when there is no single root? | `true` is an error only on a node with an incoming edge; `false` is not checked (`HCX-5`). |
| `H-R5` | Is a `null` member value a value? | No; it resolves to the column default, as any `null` cell (`HCX-7`, `NW-7`). |
| `H-R6` | How many reports for a repeating member list? | One per node and column, at the first repeat (`HCX-8`). |

### Real files checked & unverified items

- **Checked:** `Small_HCX_Example.cx2` (valid), one unlisted NDEx hierarchy without `HCX::isRoot` (valid), NDEx `a5bf5dc8-8ffb-11ef-b136-005056ae6f73` (invalid `HCX-2`: string `"2"`), and 6 synthetic fixtures in `evidence/fixtures/hcx/` (invalid `HCX-2`–`HCX-7`).
- **Not verified:** Cytoscape Web HCX code (`f3644c09`, `src/features/HierarchyViewer`) was read from source, not executed; NDEx handling of `ndexSchema` not read; cross-file validation of `HCX::members` IDs and parent/child superset checks are out of scope; `HCX::interactionNetworkUUID` string format (UUID syntax / non-empty) is not constrained beyond `string`.
