# HCX extension

Draft, 2026-12-03. Not reviewed. Rulings are Dylan's, from the 2026-12-03
discussion.

This page is the model for an extension page. It has the four parts that
[`core.md`](../core.md) section 8 names, a rule prefix of its own, and its
own conformance cases in `conformance/extensions/hcx`.

## 1. Purpose

HCX stores a hierarchy: a network whose nodes each stand for a group of nodes
in a second network, the interaction network. Cytoscape Web reads it.

The published source is "Hierarchical Network Schema for CX2 (HCX) (Version
0.1)", 2024-02-23, <https://cytoscape.org/cx/cx2/hcx-specification/>. Where
that page and Cytoscape Web disagree, this page follows Cytoscape Web.
"Differences from the published page" lists each case.

## 2. Declaration

**HCX-1.** A document is HCX when its network attribute `ndexSchema` is the
string `hierarchy_v0.1`. No rule on this page applies to any other document.

A validator SHOULD report a name that starts with `HCX::` in a document that
is not HCX. The report is a note. The document is not invalid.

## 3. Rules

A document that breaks a rule here is invalid HCX. It is still valid CX2 when
it meets the core rules. A validator reports the two results separately.

A column is read by its declared name, not its alias. A node's value is the
value in its `v`, or else the column's declared default.

### Network attributes

| Name | Type | Required | Holds |
| --- | --- | --- | --- |
| `ndexSchema` | `string` | yes | `hierarchy_v0.1` |
| `HCX::modelFileCount` | `integer` or `long` | yes | Count of files the hierarchy uses, itself included |
| `HCX::interactionNetworkUUID` | `string` | yes | Id of the interaction network |
| `HCX::interactionNetworkHost` | `string` | no | Server that holds the interaction network, such as `www.ndexbio.org` |

**HCX-2.** `HCX::modelFileCount` is present, declared `integer` or `long`,
and is 2 or more.

- An exporter MUST write an integer.
- An importer SHOULD read a string of digits (`"2"`) as that number and report it. The document stays invalid HCX.

**HCX-3.** `HCX::interactionNetworkUUID` is present on the network and
declared `string`.

Without it Cytoscape Web shows an ordinary network: `isHCX` tests for this
attribute alone (`hierarchyUtil.ts:71`).

### The tree

**HCX-4.** Exactly one node is the target of no edge. That node is the root.
An edge runs from parent (`s`) to child (`t`).

- A node may have several parents.

**HCX-5.** `HCX::isRoot` is optional. When a node has it, it is a boolean. It
is true on no node but the root, and it is not false on the root.

- An exporter SHOULD write `HCX::isRoot` on every node.
- Cytoscape Web does not read it. It takes the nodes with no incoming edge and needs exactly one (`DataBuilderUtil.ts:54`).

### Node columns

**HCX-6.** A column in this table has the type the table gives.

| Name | Type | Holds |
| --- | --- | --- |
| `HCX::isRoot` | `boolean` | Whether the node is the root |
| `HCX::members` | `list_of_integer` or `list_of_long` | Ids of nodes in the interaction network |
| `HCX::memberNames` | `list_of_string` | Names of the members |
| `HCX::interactionNetworkUUID` | `string` | An interaction network for this node alone |

**HCX-7.** The node declarations have `HCX::members` or `HCX::memberNames`,
and every node has a value in each declared one. An empty list is a value.

- When a node has both, a reader uses `HCX::members`.

**HCX-8.** A node's `HCX::members` holds no id twice, and its
`HCX::memberNames` holds no name twice.

## 4. What a tool that does not know HCX sees

- `ndexSchema` and the `HCX::` names are ordinary columns. Core rules apply to them and nothing else does.
- The hierarchy draws as an ordinary network.
- The tool keeps every column and writes it back unchanged.

## Defined by the published page, no reader

Cytoscape Web reads none of these. HiView, which the published page names, is
retired. Each is an ordinary column or an unknown aspect (UA-1): valid, kept,
and not checked.

| Item | Published meaning |
| --- | --- |
| Single-file form: `HCX::modelFileCount` 1 and `interactionNetwork::` aspects | The interaction network sits in the same document |
| `HCX::interactionNetworkName`, `HCX::interactionNetworkURL` | A link by file name or URL |
| `HCX::memberEdges` | Ids of edges in the interaction network |
| `HCX::memberQuery` | A query on the interaction network, as JSON text |
| `otherVisualProperties`, `circlePackingLayouts`, `circlePackingStyles` | HiView styles and layouts |

A single-file document as the published page describes it is invalid HCX
here (HCX-2, HCX-3).

## Differences from the published page

| # | Published page | This page | Why |
| --- | --- | --- | --- |
| 1 | Single-file and multi-file forms | Multi-file only (HCX-2) | Cytoscape Web has no code for the single-file form. No file found uses it. |
| 2 | A link is a UUID, a name or a URL, on the network or on every node | The network UUID is required (HCX-3) | Cytoscape Web treats a network as a hierarchy only when it has one. |
| 3 | `HCX::interactionNetworkHost` is not mentioned | Defined, optional | Cytoscape Web reads it; the page's own example file has it. |
| 4 | Every node should have `HCX::isRoot` | Optional; the root comes from the edges (HCX-4, HCX-5) | Cytoscape Web does not read it. A real NDEx hierarchy omits it. |
| 5 | An edge may run either way | Parent to child (HCX-4) | Cytoscape Web finds the root as the node with no incoming edge. |
| 6 | Member columns are optional | One is required, on every node (HCX-7) | Cytoscape Web's validator reports the hierarchy invalid without it. |
| 7 | `HCX::memberNames` values are unique | `HCX::members` too (HCX-8) | One rule for both lists. |
| 8 | "Should" throughout | Each rule makes a document invalid HCX or does not | A validator needs a yes or no. |

## Decided

| # | Question | Ruling (Dylan, 2026-12-03) |
| --- | --- | --- |
| H-Q1 | Is a document with `HCX::` attributes and no `ndexSchema`, or another `ndexSchema`, HCX? | No. Only `ndexSchema` `hierarchy_v0.1` declares HCX (HCX-1). A validator reports stray `HCX::` names as a note. |
| H-Q2 | Must `HCX::modelFileCount` be an integer? | Yes (HCX-2). An importer reads a digits-only string as the number and reports it. |
| H-Q3 | Must every node have `HCX::isRoot`, and exactly one be true? | No. The root is the one node with no incoming edge (HCX-4). `HCX::isRoot` is optional and must agree with it (HCX-5). |
| H-Q7 | Must a hierarchy have a member column? | Yes, with a value on every node (HCX-7). |
| H-Q4 | Is a repeated member invalid? | Yes, in both member columns (HCX-8). |
| H-Q5 | How does a hierarchy link to its interaction network? | By `HCX::interactionNetworkUUID` on the network (HCX-3). The single-file form and the name and URL links are not part of this page. |
| H-Q6 | Does the page define `HCX::interactionNetworkHost` and the HiView aspects? | The host: yes, optional. The HiView aspects: no. HiView is retired. |
| — | Which reader do the rules follow? | Cytoscape Web alone. |

## Real files checked

Checked 2026-12-03 with a scratch script that is not in the repo.

| File | HCX result | Why |
| --- | --- | --- |
| `Small_HCX_Example.cx2` (`cytoscape/cx`, `develop`, the published page's example) | valid | |
| An unlisted NDEx network, not in this repo | valid | It has no `HCX::isRoot` column. |
| NDEx network `a5bf5dc8-8ffb-11ef-b136-005056ae6f73` (dev1.ndexbio.org), not in this repo | invalid, HCX-2 | `HCX::modelFileCount` is declared `string` and holds `"2"`. |
| `evidence/fixtures/hcx/tree.valid.cx2` | invalid, HCX-2, HCX-3 | Count 1, no network UUID. Synthetic. |
| `evidence/fixtures/hcx/with-interaction-uuid.valid.cx2` | invalid, HCX-4, HCX-5, HCX-7 | Every node has an incoming edge; 25 of 50 nodes have no members. Synthetic. |
| The other four files in `evidence/fixtures/hcx` | invalid, HCX-2 to HCX-5, HCX-7 | As above, with count 1 and no network UUID. Synthetic. |

## Not verified

- Cytoscape Web's HCX code was read at commit `f3644c09` (`src/features/HierarchyViewer`). It was not run.
- What NDEx does with `ndexSchema`. Not read.
- Whether `HCX::members` ids must name nodes that exist. The interaction network is another file.
- Whether a parent's members must include its children's. Cytoscape Web logs both sets and does not check.
- What Cytoscape Web draws for a repeated member in a leaf node. It logs "Duplicate member" (`DataBuilderUtil.ts:113`).
- Edges that are not parent to child. Cytoscape Web disables Cell View when the `interaction` column holds more than one value (`circlePackingSupport.ts`). This page has no rule for it.
- An empty `HCX::interactionNetworkUUID` string, or one that is not a UUID. This page checks the type only.
