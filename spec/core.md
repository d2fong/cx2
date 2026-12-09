# CX2 Core Format

Draft (`0.1.0-draft`, 2026-12-03). Unofficial — not reviewed by the Cytoscape or NDEx teams.

This specification defines the **CX2 core format** for a single network.

**Files:**
- [`core.md`](core.md) — Normative rules (this document).
- [`core.schema.json`](core.schema.json) — JSON Schema (2020-12) for document shape.
- [`core-decisions.md`](core-decisions.md) — Non-normative rationale and open questions.

**Sources:**
- "Cytoscape Exchange Format Specification (Version 2)", 2025-07-22, <https://cytoscape.org/cx/cx2/specification/cytoscape-exchange-format-specification-(version-2)/>.
- "CX2 Visual Styles", 2025-02-10, <https://cytoscape.org/cx/cx2/cx2-visual-styles/>. Section 3 takes the Desktop names, the Desktop value conversions and `nodeImageFit` from it. `core-decisions.md` lists where the spec departs from it. The page text as read is in [`evidence/visual-styles-page/page.txt`](../evidence/visual-styles-page/page.txt).

**Keywords:**
- **MUST / MUST NOT** — Validity requirement. Breaking a MUST bullet of any rule in sections 2–5 makes the document invalid.
- **SHOULD / SHOULD NOT** — Exporter recommendation (does not affect validity).
- **MAY** — Optional behavior.

Severity is defined once, in section 1 "Diagnostics", for every page.

---

## 1. Scope and terms

**Scope:**
- **One network per file:** Multi-network Cytoscape collections are outside this specification (`cySubNetworks` and `cartesianLayout` are treated as unknown aspects under `UA-1`).
- **Modular layers:** Streamability (section 7) and extensions (section 8) are validated separately from the core.
- **Rule IDs:** Every normative rule carries an identifier (e.g., `NW-4`) that validators MAY cite in diagnostics.

### Terms

| Term | Meaning |
| --- | --- |
| Document | One CX2 file. |
| Valid / Invalid | Meets every rule in sections 2–5, or breaks at least one. |
| Exporter / Importer | Software that writes or reads a CX2 document. |
| Model | What a document means, independent of its JSON spelling (section 6, "The import model"). |
| Round trip | Import a document, export it, import the output (`EX-5`). |
| Streamable | A separate one-pass profile (section 7, [`streamable.md`](streamable.md)). |
| Extension | A named convention layered on core CX2 (section 8), validated independently. |
| Diagnostic | One finding a validator reports: rule, severity, path, message. |

### Diagnostics

A validator reports what it finds as diagnostics. Each diagnostic has four fields:

| Field | Value |
| --- | --- |
| `rule` | The rule ID, e.g. `NW-4`. |
| `severity` | `error`, `warning` or `info`. |
| `path` | A JSON Pointer (RFC 6901) to the value at fault. `""` is the whole document; `/3/nodes/0/id` is the `id` of the first node in entry 3. |
| `message` | Free text for a person. Not compared by conformance runs. |

Severity follows from the bullet a document breaks, on every page (core, streamable, extensions):

| Severity | When | Effect on validity |
| --- | --- | --- |
| `error` | The document breaks a MUST or MUST NOT bullet. | Invalid for that page's result. |
| `warning` | A bullet asks validators to report a condition that breaks no MUST (`streamable.md` `SD-1`: `status.error` text with `success: true`; `custom-graphics.md`: an undeclared data column). | None. |
| `info` | A note that breaks nothing (`hcx.md` `HCX-1`: an `HCX::` column declared in a document that is not HCX). | None. |

- A rule with no MUST bullet (`ST-9`, `ST-11`, `HCX-1`) never yields `error`.
- In a rule that has both, only its MUST bullets yield `error`. Its SHOULD bullets are exporter advice; validators do not report them.
- A document is valid for a page when no diagnostic of that page has severity `error`. Core, streamable and each extension give separate results (sections 7 and 8).
- A conformance run compares verdicts and rule IDs; `README.md` "Conformance criteria" says how each manifest's `ruleMatch` reads.

---

## 2. The network

A network contains **nodes**, **edges**, and three attribute tables: one for **nodes**, one for **edges**, and one for the **network** itself. Each node, edge, or network holds at most one value per column in its table.

### Nodes and edges

**NW-1 — Node IDs:**
- Every node MUST have a unique integer `id`.
- Allowed range: `-(2^53 - 1)` to `2^53 - 1` (`long`). This same range applies to edge `id`, edge `s`, edge `t`, and bypass `id`.

**NW-2 — Edge IDs:**
- Every edge MUST have a unique integer `id` among edges.
- A node and an edge MAY share the same `id`.

**NW-3 — Edge endpoints:**
- Every edge MUST specify `s` (source) and `t` (target), each matching an existing node `id`.
- Self-loops (`s == t`) and parallel edges (multiple edges between the same two nodes) are valid.

```json
// Valid
{ "nodes": [{ "id": 1 }, { "id": 2 }] },
{ "edges": [{ "id": 1, "s": 1, "t": 2 }, { "id": 2, "s": 2, "t": 2 }] }

// Invalid (no node has id 9)
{ "id": 3, "s": 1, "t": 9 }
```

### Columns and types

**NW-4 — Declarations:**
- Every attribute value MUST belong to a declared column (name and type).
- Types are never inferred from values.
- Unused declarations are valid; a document with no attribute values needs no declarations.

**NW-5 — Column types:**
- Every column type MUST be one of the ten types below (other names, such as `float`, are invalid):

| Type | Value |
| --- | --- |
| `string` | Text. |
| `integer` | Whole number from `-2,147,483,648` to `2,147,483,647`. |
| `long` | Whole number from `-(2^53 - 1)` to `2^53 - 1`. |
| `double` | Finite number (`NaN` and `Infinity` have no representation). |
| `boolean` | `true` or `false`. |
| `list_of_string`, `list_of_integer`, `list_of_long`, `list_of_double`, `list_of_boolean` | Flat array whose elements all match the base type. Empty arrays (`[]`) are valid. |

**NW-6 — Type matching:**
- Every value MUST match its column's declared type:
  - `integer` and `long` values MUST be whole numbers within range. `7.0` and `7e0` are whole numbers (`FL-9`).
  - Numeric columns MUST NOT contain numeric strings.
  - Lists MUST be flat and homogeneous.

| Column type | Valid | Invalid |
| --- | --- | --- |
| `integer` | `7`, `7.0` | `1.5`, `"7"`, `3000000000` |
| `long` | `3000000000` | `9007199254740993` |
| `double` | `0.25`, `3` | `"NaN"` |
| `list_of_string` | `[]`, `["a", "b"]` | `["a", 1]`, `[["a"]]`, `["a", null]` |

**NW-7 — Null values:**
- A `null` table cell or network attribute means "no value" (equivalent to omitting the key; resolves to the column's default if one is declared under `NW-11`).
- `null` MUST NOT be used for:
  - a column declaration (`"score": null` in `attributeDeclarations`)
  - a declared default value
  - a list element
  - a visual property value
- **Exporter advice:** SHOULD omit the key instead of writing `null`.

```json
// Valid
{ "id": 1, "v": { "score": null } }

// Invalid (null inside a list)
{ "id": 1, "v": { "tags": ["a", null] } }
```

**NW-8 — Column names:**
- Column names are case-sensitive (`score` and `Score` are distinct) and MUST be unique within one table.
- **Exporter advice:** SHOULD avoid names that differ only by case (see Appendix A).

### Aliases

Node and edge columns MAY declare a short alias (`a`) that elements use in place of the full column name.

**NW-9 — Alias uniqueness:**
- Within one table, every column name and alias MUST resolve to exactly one column.
- An alias MUST NOT equal another column's name or alias (it MAY equal its own column's name).

```json
// Valid
"nodes": { "name": { "d": "string", "a": "n" }, "score": { "d": "double", "a": "s" } }

// Invalid ("name" collides with column "name")
"nodes": { "name": { "d": "string", "a": "n" }, "score": { "d": "double", "a": "name" } }
```

**NW-10 — Using aliases:**
- When a column declares an alias, element `v` objects MUST use the alias — the full column name is invalid in `v`.
- Visual mappings still reference the full column name (section 3).

```json
// Given declaration: "name": { "d": "string", "a": "n" }

// Valid
{ "id": 1, "v": { "n": "a" } }

// Invalid (full column name used, or both keys used)
{ "id": 1, "v": { "name": "a" } }
{ "id": 1, "v": { "name": "a", "n": "b" } }
```

### Defaults

Node and edge columns MAY declare a default value (`v`).

**NW-11 — Default values:**
- A declared default MUST match its column's type (`NW-6`, `NW-7`).
- Any element omitting the column takes the default (`0`, `false`, and `""` are valid defaults).
- A column with a default cannot represent "no value" on an element.

```json
// Declaration
"nodes": { "weight": { "d": "integer", "v": 0 } }

// Node { "id": 1 } has weight 0.
```

### Network attributes

**NW-12 — Network columns:**
- Network column declarations MUST contain only a name and a type — aliases (`a`) and defaults (`v`) are invalid.

### Positions

**NW-13 — Node positions:**
- Coordinates are optional per node; all present coordinates MUST be finite numbers:

| Coordinates present | Valid? | Meaning |
| --- | --- | --- |
| *(none)* | Valid | Unpositioned (NOT at `0, 0`) |
| `x` and `y` | Valid | 2D position |
| `x`, `y`, and `z` | Valid | 3D position |
| `x` only, `y` only, or `z` without both `x` and `y` | Invalid | Incomplete coordinates |

- **Coordinate system:** `x` increases right and `y` increases down, in the same units as size visual properties (e.g., a node at `x: 100` with `NODE_WIDTH: 40` spans `80` to `120`). The core does not define `z` direction or use.
- **Streamability note:** Mixing positioned and unpositioned nodes is valid in core, but not streamable ([`streamable.md`](streamable.md), `SD-7`).

### Reserved names

**NW-14 — Reserved column names:**
- The columns below are optional to declare, but if declared they MUST use the required type (checked by column name, not alias):

| Table | Column name | Required type |
| --- | --- | --- |
| Network | `name`, `description`, `version`, `shared name` | `string` |
| Node, edge | `name`, `shared name` | `string` |
| Node, edge | `selected` | `boolean` |
| Edge | `interaction`, `shared interaction` | `string` |

- **Ordinary columns:** All other column names — including `id` (which lives inside `v` and never collides with the element `id`) and extension-prefixed names (`HCX::isRoot`) — MAY use any of the ten types.
- **Exporter advice** (see Appendix A for tool behavior):

| Table | Column name | Exporter SHOULD |
| --- | --- | --- |
| Node, edge, network | `SUID` | Not write it. |
| Network | `selected` | Not write it. |
| Node | `represents`, `alias` | Declare `string` and `list_of_string`, respectively. |

---

## 3. The style

A style defines how the network, nodes, and edges are drawn using three mechanisms: **defaults**, **mappings** from columns, and per-element **bypasses**.

### Visual properties

**ST-1 — Allowed property names:**
- Visual property names MUST appear in the table below; any unrecognized property name is invalid. The empty name `""` is unrecognized.

**ST-2 — Property groups:**
- Every visual property belongs to one group (`network`, `node`, or `edge`):
  - `node` properties MUST appear only in node defaults, node mappings, or node bypasses.
  - `edge` properties MUST appear only in edge defaults, edge mappings, or edge bypasses.
  - `network` properties MUST appear only in network defaults.

Mappings legend: **P** = passthrough, **D** = discrete, **C** = continuous. `<i>` is a slot from `1` to `9` (118 names total).

The Desktop name column is informative. It gives the name Cytoscape Desktop uses for the property, from the page "CX2 Visual Styles" (listed under Sources at the top of this page). "—" means the page gives none. Desktop value conversions are listed after the table.

| Name | Group | Value type | Mappings | Desktop name |
| --- | --- | --- | --- | --- |
| `NETWORK_BACKGROUND_COLOR` | network | colour | none | `NETWORK_BACKGROUND_PAINT` |
| `NODE_SHAPE` | node | node shape | P, D, C | `NODE_SHAPE` |
| `NODE_BACKGROUND_COLOR` | node | colour | P, D, C | `NODE_FILL_COLOR` |
| `NODE_BORDER_COLOR` | node | colour | P, D, C | `NODE_BORDER_PAINT` |
| `NODE_LABEL_COLOR` | node | colour | P, D, C | `NODE_LABEL_COLOR` |
| `NODE_LABEL_BACKGROUND_COLOR` | node | colour | P, D, C | `NODE_LABEL_BACKGROUND_COLOR` |
| `NODE_WIDTH` | node | number above 0 | P, D, C | `NODE_WIDTH` |
| `NODE_HEIGHT` | node | number above 0 | P, D, C | `NODE_HEIGHT` |
| `NODE_BACKGROUND_OPACITY` | node | number, 0 to 1 | P, D, C | `NODE_TRANSPARENCY` |
| `NODE_BORDER_OPACITY` | node | number, 0 to 1 | P, D, C | `NODE_BORDER_TRANSPARENCY` |
| `NODE_LABEL_OPACITY` | node | number, 0 to 1 | P, D, C | `NODE_LABEL_TRANSPARENCY` |
| `NODE_VISIBILITY` | node | visibility | P, D, C | `NODE_VISIBLE` |
| `NODE_BORDER_STYLE` | node | border style | P, D, C | `NODE_BORDER_LINE_TYPE` |
| `NODE_BORDER_WIDTH` | node | number, 0 or more | P, D, C | `NODE_BORDER_WIDTH` |
| `NODE_LABEL` | node | string | P, D, C | `NODE_LABEL` |
| `NODE_LABEL_FONT_SIZE` | node | whole number above 0 | P, D, C | `NODE_LABEL_FONT_SIZE` |
| `NODE_LABEL_FONT_FACE` | node | font face | P, D | `NODE_LABEL_FONT_FACE` |
| `NODE_LABEL_POSITION` | node | label position | P, D | `NODE_LABEL_POSITION` |
| `NODE_LABEL_ROTATION` | node | number | P, D, C | `NODE_LABEL_ROTATION` |
| `NODE_LABEL_MAX_WIDTH` | node | number above 0 | P, D, C | `NODE_LABEL_WIDTH` |
| `NODE_Z_LOCATION` | node | number | P, D, C | `NODE_Z_ORDER` |
| `NODE_SELECTED_PAINT` | node | colour | P, D, C | `NODE_SELECTED_PAINT` |
| `NODE_CUSTOMGRAPHICS_<i>` | node | custom graphics | P, D | `NODE_CUSTOMGRAPHICS_<i>` |
| `NODE_CUSTOMGRAPHICS_POSITION_<i>` | node | custom graphics position | P, D, C | `NODE_CUSTOMGRAPHICS_POSITION_<i>` |
| `NODE_CUSTOMGRAPHICS_SIZE_<i>` | node | number, 0 or more | P, D, C | `NODE_CUSTOMGRAPHICS_SIZE_<i>` |
| `COMPOUND_NODE_PADDING` | node | any (not read) | P, D, C | `COMPOUND_NODE_PADDING` |
| `COMPOUND_NODE_SHAPE` | node | compound node shape | P, D, C | `COMPOUND_NODE_SHAPE` |
| `NODE_LABEL_BACKGROUND_OPACITY` | node | number, 0 to 1 | P, D, C | `NODE_LABEL_BACKGROUND_TRANSPARENCY` |
| `NODE_LABEL_BACKGROUND_SHAPE` | node | any (not read) | P, D, C | `NODE_LABEL_BACKGROUND_SHAPE` |
| `NODE_SELECTED` | node | boolean | P, D | — |
| `NODE_X_LOCATION` | node | number | P, D, C | `NODE_X_LOCATION` |
| `NODE_Y_LOCATION` | node | number | P, D, C | `NODE_Y_LOCATION` |
| `NODE_IMAGE_<i>` | node | string | P, D, C | — |
| `NODE_IMAGE_<i>_POSITION` | node | image position | P, D | — |
| `NODE_IMAGE_<i>_SIZE` | node | image size | P, D | — |
| `EDGE_WIDTH` | edge | number above 0 | P, D, C | `EDGE_WIDTH` |
| `EDGE_LINE_COLOR` | edge | colour | P, D, C | `EDGE_UNSELECTED_PAINT` |
| `EDGE_SOURCE_ARROW_COLOR` | edge | colour | P, D, C | `EDGE_SOURCE_ARROW_UNSELECTED_PAINT` |
| `EDGE_TARGET_ARROW_COLOR` | edge | colour | P, D, C | `EDGE_TARGET_ARROW_UNSELECTED_PAINT` |
| `EDGE_LABEL_COLOR` | edge | colour | P, D, C | `EDGE_LABEL_COLOR` |
| `EDGE_LABEL_BACKGROUND_COLOR` | edge | colour | P, D, C | `EDGE_LABEL_BACKGROUND_COLOR` |
| `EDGE_OPACITY` | edge | number, 0 to 1 | P, D, C | `EDGE_TRANSPARENCY` |
| `EDGE_LABEL_OPACITY` | edge | number, 0 to 1 | P, D, C | `EDGE_LABEL_TRANSPARENCY` |
| `EDGE_CURVE_STYLE` | edge | curve style | P, D, C | `EDGE_BEND` (as the page states; under verification) |
| `EDGE_LINE_STYLE` | edge | line style | P, D, C | `EDGE_LINE_TYPE` |
| `EDGE_SOURCE_ARROW_SHAPE` | edge | arrow shape | P, D, C | `EDGE_SOURCE_ARROW_SHAPE` |
| `EDGE_TARGET_ARROW_SHAPE` | edge | arrow shape | P, D, C | `EDGE_TARGET_ARROW_SHAPE` |
| `EDGE_SOURCE_ARROW_FILL` | edge | arrow fill | P, D, C | — |
| `EDGE_TARGET_ARROW_FILL` | edge | arrow fill | P, D, C | — |
| `EDGE_SOURCE_ARROW_SIZE` | edge | number, 0 or more | P, D, C | `EDGE_SOURCE_ARROW_SIZE` |
| `EDGE_TARGET_ARROW_SIZE` | edge | number, 0 or more | P, D, C | `EDGE_TARGET_ARROW_SIZE` |
| `EDGE_VISIBILITY` | edge | visibility | P, D, C | `EDGE_VISIBLE` |
| `EDGE_LABEL` | edge | string | P, D, C | `EDGE_LABEL` |
| `EDGE_LABEL_FONT_SIZE` | edge | whole number above 0 | P, D, C | `EDGE_LABEL_FONT_SIZE` |
| `EDGE_LABEL_FONT_FACE` | edge | font face | P, D | `EDGE_LABEL_FONT_FACE` |
| `EDGE_LABEL_ROTATION` | edge | number | P, D, C | `EDGE_LABEL_ROTATION` |
| `EDGE_LABEL_MAX_WIDTH` | edge | number above 0 | P, D, C | `EDGE_LABEL_WIDTH` |
| `EDGE_Z_LOCATION` | edge | number | P, D, C | — |
| `EDGE_SELECTED_PAINT` | edge | colour | P, D, C | `EDGE_SELECTED_PAINT` |
| `EDGE_CONTROL_POINTS` | edge | control points | P, D | — |
| `EDGE_CURVED` | edge | boolean | P, D | `EDGE_CURVED` |
| `EDGE_LABEL_AUTOROTATE` | edge | boolean | P, D | `EDGE_LABEL_AUTOROTATE` |
| `EDGE_LABEL_BACKGROUND_OPACITY` | edge | number, 0 to 1 | P, D, C | `EDGE_LABEL_BACKGROUND_TRANSPARENCY` |
| `EDGE_LABEL_BACKGROUND_SHAPE` | edge | any (not read) | P, D, C | `EDGE_LABEL_BACKGROUND_SHAPE` |
| `EDGE_LABEL_POSITION` | edge | edge label position | P, D | `EDGE_LABEL_POSITION` |
| `EDGE_SELECTED` | edge | any (not read) | P, D | `EDGE_SELECTED` |
| `EDGE_SOURCE_ARROW_SELECTED_PAINT` | edge | colour | P, D, C | `EDGE_SOURCE_ARROW_SELECTED_PAINT` |
| `EDGE_TARGET_ARROW_SELECTED_PAINT` | edge | colour | P, D, C | `EDGE_TARGET_ARROW_SELECTED_PAINT` |
| `EDGE_STACKING` | edge | edge stacking | P, D, C | `EDGE_STACKING` |
| `EDGE_STACKING_DENSITY` | edge | number | P, D, C | `EDGE_STACKING_DENSITY` |
| `EDGE_STROKE_SELECTED_PAINT` | edge | colour | P, D, C | `EDGE_STROKE_SELECTED_PAINT` |
| `EDGE_TOOLTIP` | edge | string | P, D, C | — |
| `EDGE_Z_ORDER` | edge | number | P, D, C | `EDGE_Z_ORDER` |

**Desktop value conversions** (informative, from the page). CX2 values are as the table above states; Desktop stores these properties in another form:

| CX2 | Desktop |
| --- | --- |
| Opacity, a number from 0 to 1 (`NODE_BACKGROUND_OPACITY`, `NODE_BORDER_OPACITY`, `NODE_LABEL_OPACITY`, `NODE_LABEL_BACKGROUND_OPACITY`, `EDGE_OPACITY`, `EDGE_LABEL_OPACITY`, `EDGE_LABEL_BACKGROUND_OPACITY`) | Transparency, an integer from 0 to 255. 0 is transparent in both. |
| `NODE_VISIBILITY`, `EDGE_VISIBILITY`: `element`, `none` | `NODE_VISIBLE`, `EDGE_VISIBLE`: `true`, `false` |
| `NODE_BORDER_STYLE`: `dashed`, `dotted` | `NODE_BORDER_LINE_TYPE`: `long_dash`, `dot`. The page states this for the border only, not for `EDGE_LINE_STYLE`. |

### Value types

**ST-3 — Property value types:**
- Every visual property value MUST match its value type across defaults, mappings, and bypasses.
- Enum lists below are fixed; unrecognized enum values are invalid.

| Value type | Allowed values |
| --- | --- |
| colour | `#RRGGBB` string (six hex digits, either case), or a CSS named colour (below). |
| number | Finite JSON number (`"10.0"` is invalid). |
| number above 0; number, 0 or more; number, 0 to 1 | Finite number in that range. |
| whole number above 0 | Positive integer. |
| string | JSON string. |
| boolean | `true` or `false` (`"true"` is invalid). |
| any (not read) | Any non-null JSON value (the core does not interpret it). |
| node shape | `rectangle`, `diamond`, `ellipse`, `hexagon`, `octagon`, `parallelogram`, `round-rectangle`, `triangle`, `vee` |
| line style | `solid`, `dotted`, `dashed`. Desktop styles (below): `equal_dash`, `dash_dot`, `zigzag`, `sinewave`, `vertical_slash`, `forward_slash`, `backward_slash`, `contiguous_arrow`, `separate_arrow`, `marquee_dash`, `marquee_equal`, `marquee_dash_dot`, `parallel_lines` |
| border style | `solid`, `dotted`, `dashed`, `double`. Desktop styles (below): `equal_dash`, `dash_dot`, `zigzag`, `sinewave`, `vertical_slash`, `forward_slash`, `backward_slash`, `contiguous_arrow`, `separate_arrow`, `marquee_dash`, `marquee_equal`, `marquee_dash_dot` |
| arrow shape | `triangle`, `circle`, `diamond`, `square`, `tee`, `arrow`, `triangle-cross`, `open_circle`, `open_diamond`, `open_square`, `open_delta`, `cross_open_delta`, `none`. Desktop shapes (below): `half_circle`, `open_half_circle`, `half_top`, `half_bottom`, `delta_short_1`, `delta_short_2`, `arrow_short`, `diamond_short_1`, `diamond_short_2` |
| arrow fill | `filled`, `hollow` |
| curve style | `straight`, `segments`, `bezier`, `unbundled-bezier` |
| visibility | `element`, `none` |
| edge stacking | `AUTO_BEND`, `HAYSTACK` |
| compound node shape | `RECTANGLE`, `ROUND_RECTANGLE`, `TRIANGLE`, `PARALLELOGRAM`, `DIAMOND`, `ELLIPSE`, `HEXAGON`, `OCTAGON`, `VEE` (uppercase with underscores; `round-rectangle` is invalid) |
| control points | Array of control-point objects (below); `[]` is valid. |
| object value types | Structured objects defined in the tables below (no unknown keys permitted). |

**Desktop styles and shapes:**
- The Desktop values in the line style, border style and arrow shape rows are valid. Cytoscape Desktop 3.10.5 writes them.
- Each is the Desktop name lowercased, as ndex-object-model 2.5.7 writes it. `MARQUEE_DASH` becomes `marquee_dash`.
- ndex-object-model renames six: `LONG_DASH` to `dashed`, `DOT` to `dotted`, border `PARALLEL_LINES` to `double`, `DELTA` to `triangle`, `CROSS_DELTA` to `triangle-cross`, `T` to `tee`.
- The upper-case Desktop name (`MARQUEE_DASH`) is invalid.
- **Importer advice:** a reader that cannot draw a Desktop style SHOULD draw `solid`; one that cannot draw a Desktop arrow shape SHOULD draw `triangle`. Cytoscape Web draws an unknown line style solid (`unsupported-line-type`).
- Sources: `DVisualLexicon`, `LineTypeVisualProperty` and `ArrowShapeVisualProperty` in Desktop 3.10.5; ndex-object-model 2.5.7 `CXToCX2VisualPropertyConverter`. Read from bytecode, not run.

**Named colours:**
- A colour MAY be one of the 148 named colours of CSS Color Module Level 4, §6.1 (<https://www.w3.org/TR/css-color-4/#named-colors>), such as `red` or `rebeccapurple`.
- The name MUST be lowercase. `Red` and `RED` are invalid.
- A name means the sRGB value CSS Color 4 gives it: `red` is `#FF0000`. Continuous mappings interpolate that value.
- `transparent`, `currentcolor`, `#RGB`, `#RRGGBBAA`, `rgb()` and `hsl()` are invalid. Opacity has its own properties.
- **Importer advice:** SHOULD read a name in any case, as cytoscape.js does (`colorname2tuple` lowercases it).
- **Exporter advice:** SHOULD write `#RRGGBB`. Whether Cytoscape Desktop reads a named colour is not determined.
- Cytoscape Web writes `EDGE_SELECTED_PAINT: "red"` (`conformance/real/multi-style.cx2`).
- Custom graphics colours stay `#RRGGBB` only (`extensions/custom-graphics.md` CG-3).

**Font face:**

| Key | Required | Value |
| --- | --- | --- |
| `FONT_FAMILY` | yes | `serif`, `sans-serif`, `monospace` |
| `FONT_STYLE` | yes | `normal`, `italic` |
| `FONT_WEIGHT` | yes | `normal`, `bold` |
| `FONT_NAME` | no | Any string (a renderer MAY ignore it). |

**Label position** (all 7 keys required):

| Key | Value |
| --- | --- |
| `HORIZONTAL_ALIGN`, `HORIZONTAL_ANCHOR`, `JUSTIFICATION` | `left`, `center`, `right` |
| `VERTICAL_ALIGN`, `VERTICAL_ANCHOR` | `top`, `center`, `bottom` |
| `MARGIN_X`, `MARGIN_Y` | Finite number |

**Custom graphics** (outer shape only; `properties` contents are defined in [`extensions/custom-graphics.md`](extensions/custom-graphics.md)):

| Key | Required | Value |
| --- | --- | --- |
| `type` | yes | `chart`, `image` |
| `name` | yes | Chart or image kind name (string) |
| `properties` | yes | JSON object (not interpreted by core) |

**Image size** (both keys required; no unknown keys):

| Key | Value |
| --- | --- |
| `WIDTH`, `HEIGHT` | Number, `0` or more |

**Image position** (all 6 keys required; no unknown keys):

| Key | Value |
| --- | --- |
| `HORIZONTAL_ALIGN`, `HORIZONTAL_ANCHOR` | `left`, `center`, `right` |
| `VERTICAL_ALIGN`, `VERTICAL_ANCHOR` | `top`, `center`, `bottom` |
| `MARGIN_X`, `MARGIN_Y` | Finite number |

**Edge label position** (all 5 keys required; no unknown keys):

| Key | Value |
| --- | --- |
| `JUSTIFICATION` | `left`, `center`, `right` |
| `MARGIN_X`, `MARGIN_Y` | Finite number |
| `EDGE_ANCHOR`, `LABEL_ANCHOR` | `C`, `N`, `NE`, `E`, `SE`, `S`, `SW`, `W`, `NW` |

**Control points** (array of objects; all 3 keys required per element; no unknown keys):

| Key | Value |
| --- | --- |
| `sin` | Number — holds the **cosine** of the handle angle (swapped relative to key name for Cytoscape/NDEx compatibility). |
| `cos` | Number — holds the **sine** of the handle angle. |
| `ratio` | Number (no range enforced by core). |

**Custom graphics position** (all 5 keys required; no unknown keys):

| Key | Value |
| --- | --- |
| `JUSTIFICATION` | `left`, `center`, `right` |
| `MARGIN_X`, `MARGIN_Y` | Finite number |
| `ENTITY_ANCHOR`, `GRAPHICS_ANCHOR` | `C`, `N`, `NE`, `E`, `SE`, `S`, `SW`, `W`, `NW` |

### Defaults

A default assigns one property value to an entire group (`network`, `node`, or `edge`).

```json
// Valid
"default": { "node": { "NODE_WIDTH": 40, "NODE_BACKGROUND_COLOR": "#89D0F5" } }

// Invalid: wrong value type (ST-3), unknown name (ST-1), wrong group (ST-2)
"default": { "node": { "NODE_WIDTH": "40", "NODE_GLOW": 1, "EDGE_WIDTH": 2 } }
```

### Mappings

A mapping computes a node or edge property from one column of that element's table, referenced by **full column name** (not alias).

**ST-4 — Mapping types:**
- Every mapping MUST have `type` set to `PASSTHROUGH`, `DISCRETE`, or `CONTINUOUS`.

**ST-5 — Allowed mappings per property:**
- A property MUST use only the mapping types listed in its row of the visual properties table.
- Network properties MUST NOT have mappings.

**ST-6 — Passthrough mappings:**
- Uses the element's column value directly as the visual property value.
- MUST NOT include a `map` array.

**ST-7 — Discrete mappings:**
- Maps distinct column values (`v`) to property values (`vp`).
- Each column value `v` MUST appear at most once.
- Each `vp` MUST match the property's value type (`ST-3`).

```json
"NODE_SHAPE": {
  "type": "DISCRETE",
  "definition": {
    "attribute": "kind",
    "map": [
      { "v": "gene", "vp": "ellipse" },
      { "v": "drug", "vp": "diamond" }
    ]
  }
}
```

**ST-8 — Continuous mappings:**
- Lists ordered numeric ranges covering every real number exactly once:
  - MUST contain at least **two** ranges, in ascending order.
  - The first range MUST omit `min` / `minVPValue`; the last range MUST omit `max` / `maxVPValue`.
  - Every middle range MUST have both bounds, with `min <= max`.
  - Each range's `max` MUST equal the next range's `min` (no gaps or overlaps).
  - Every bound value (`minVPValue`, `maxVPValue`) MUST match the property's value type (`ST-3`).
- At a shared boundary between adjacent ranges:

| Inclusion at shared bound | Valid? |
| --- | --- |
| Included by exactly one neighbor | Valid |
| Included by both neighbors with the **same** value | Valid |
| Included by both neighbors with **different** values | Invalid |
| Included by neither neighbor (gap at bound) | Invalid |

```json
// Valid (boundary 5 is included by range 2 only; also valid if range 3 sets includeMin: true with minVPValue: 60)
"map": [
  { "max": 0, "maxVPValue": 10, "includeMax": false },
  { "min": 0, "max": 5, "minVPValue": 10, "maxVPValue": 60, "includeMin": true, "includeMax": true },
  { "min": 5, "minVPValue": 60, "includeMin": false }
]
```

**ST-9 — Unmatched mappings are valid:**
- A mapping that does not fit the data is valid; it simply does not apply, leaving the default in force:

| Situation | Result |
| --- | --- |
| Mapped column is not declared | Applies to no element |
| Mapping declares a column type differing from `attributeDeclarations` | Applies to no element |
| Continuous mapping targets a non-numeric column (not `integer`, `long`, or `double`) | Applies to no element |
| Passthrough mapping targets an incompatible column type (table below) | Applies to no element |
| Element has no value in the column | Does not apply to that element |
| Discrete mapping has no entry for the element's value | Does not apply to that element |

**Passthrough column compatibility:**

| Property value type | Compatible column types | Applies when |
| --- | --- | --- |
| string | Any of the ten types | Always (converted to text) |
| number (and ranged numbers) | `integer`, `long`, `double` | Value is in the property's range |
| boolean | `boolean` | Always |
| colour, enums | `string` | Value is a valid colour or enum member |
| custom graphics | `string` | Value names an image (see [`extensions/custom-graphics.md`](extensions/custom-graphics.md)) |
| Any other object type, control points | None | Never |
| any (not read) | Any | Not interpreted by core |

### Bypasses

**ST-10 — Bypass targets and values:**
- Every bypass MUST reference an existing node or edge `id`.
- Every property in a bypass MUST belong to the matching group (`ST-2`) and match its value type (`ST-3`).

### Precedence

**ST-11 — Style resolution order:**
- For any element and visual property, the effective value is the first present in:
  1. Element bypass (`nodeBypasses` / `edgeBypasses`)
  2. Applicable mapping (`ST-9`)
  3. Group `default`
  4. Renderer-chosen fallback (not standardized; see Appendix B for Cytoscape Desktop defaults)
- A document that needs identical rendering across tools SHOULD set every property it relies on in `default`.

### Editor switches

`visualEditorProperties` holds four switches and four view settings.

**ST-12 — Editor switches and view settings:**
- Every switch value MUST be a boolean (`true` or `false`; `"true"` is invalid):

| Switch | Effect when `true` | Default when absent |
| --- | --- | --- |
| `nodeSizeLocked` | Node width equals height (`NODE_WIDTH` is not drawn). | `false` |
| `arrowColorMatchesEdge` | Both arrow colors match edge line color (`EDGE_SOURCE_ARROW_COLOR` and `EDGE_TARGET_ARROW_COLOR` are not drawn). | `false` |
| `nodeCustomGraphicsSizeSync` | Each custom graphic matches its node size (`NODE_CUSTOMGRAPHICS_SIZE_<i>` is not read). | `true` |
| `nodeImageFit` | Images fit within node boundaries in Cytoscape Desktop (the page's wording; Desktop's handling is not verified). | not stated |

- Overridden defaults, mappings, and bypasses remain valid in the document and MUST be preserved on export.
- **Exporter advice:** SHOULD write `nodeSizeLocked`, `arrowColorMatchesEdge` and `nodeCustomGraphicsSizeSync`.

**View settings** (importers MAY ignore these):

| Setting | Value |
| --- | --- |
| `NETWORK_CENTER_X_LOCATION`, `NETWORK_CENTER_Y_LOCATION`, `NETWORK_SCALE_FACTOR` | Finite number |
| `tableDisplayConfiguration` | Table display object (below; no unknown keys at any level) |

| Object | Key | Required | Value |
| --- | --- | --- | --- |
| Table display | `nodeTable`, `edgeTable` | yes | Table object (there is no network table) |
| Table | `columnConfiguration` | yes | Array of column entries (array order = display order) |
| Table | `sortColumn` | no | `string` |
| Table | `sortDirection` | no | `ascending` or `descending` |
| Column entry | `attributeName` | yes | `string` (unmatched names are valid and ignored; omitted columns are shown) |
| Column entry | `visible` | yes | `boolean` |
| Column entry | `columnWidth` | no | Finite number |

---

## 4. The file

This section specifies how a CX2 network and style are encoded as JSON. [`core.schema.json`](core.schema.json) enforces JSON structure; this section adds the remaining rules.

**FL-1 — Top-level array and descriptor:**
- A document MUST be a non-empty JSON array.
- Its first element MUST be the descriptor object containing `CXVersion`.
- Bytes that decode under `FL-8` but are not one RFC 8259 JSON text break this rule. That covers an empty file, a syntax error, trailing content after the value, comments, trailing commas, single-quoted strings, and the `NaN`, `Infinity` and `-Infinity` tokens (RFC 8259, section 6).
- Whitespace (space, tab, line feed, carriage return) MAY surround the value, in any amount.
- A validator reports text that is not JSON as one `FL-1` error at path `""`. It checks no other rule of sections 2–5 on that document, since no value exists. `FL-8` is checked first, on the bytes.
- **Exporter advice:** SHOULD write `CXVersion` as the descriptor's first key (see Appendix A).

**FL-2 — Aspect entries:**
- Every element after the descriptor MUST be a JSON object with exactly one key (the aspect name) whose value is a JSON array.

**FL-3 — Unique aspect names:**
- Each aspect name MUST appear at most once in the document.
- Aspects MAY appear in any order in the core.

**FL-4 — Fixed-cardinality aspects:**
- When present, these aspects MUST hold the element count below:

| Aspect | Required element count |
| --- | --- |
| `attributeDeclarations` | 0 or 1 |
| `networkAttributes` | 0 or 1 |
| `visualProperties` | Exactly 1 |
| `visualEditorProperties` | Exactly 1 |

**FL-5 — No unknown keys on core objects:**
- Core objects defined by this specification MUST NOT contain unrecognized keys (except the `attributeDeclarations` element, which MAY contain keys for other aspect names).
- Unknown keys are invalid on: descriptor, node, edge, column declaration, `visualProperties`, mapping, mapping `definition`, map entry, bypass, `visualEditorProperties`, `tableDisplayConfiguration`, and every object-valued visual property.

**FL-6 — Schema compliance and unique JSON keys:**
- Every object MUST match its table below and [`core.schema.json`](core.schema.json).
- No JSON object MAY repeat a key.
- Keys compare by code point after escapes are decoded: a key spelled with the `\u` escape for 0069 then `d` is the same key as `"id"`. Validators MUST detect repeats from the text, not the parsed value.
- Key order is not significant for validity. A round trip need not keep key order.
- Each `pattern` in the schema is an ECMA-262 regular expression (JSON Schema 2020-12, section 6.4): `$` matches only at the end of the string, so `"2.0\n"` does not match `^2\.[0-9]+$`.
- A validator in another language MUST give the ECMA-262 result. Python `re` and `java.util.regex` let `$` match before a final `\n`: anchor with `\Z` (Python) or `\z` (Java), or reject a final newline in code.
- Places where arbitrary keys ARE permitted:

| Location | Why arbitrary keys are allowed |
| --- | --- |
| Document entry (`{ "<aspect>": [...] }`) | Unknown aspect names are valid (`UA-1`). |
| `v` object, `networkAttributes` element, declaration section | Keys are user-defined column names. |
| `attributeDeclarations` element | May hold declaration objects for unknown aspects. |
| Custom graphics `properties` | Defined by [`extensions/custom-graphics.md`](extensions/custom-graphics.md). |
| `metaData` or `status` element | Defined in section 7 (`FL-7` reads `success` only). |
| Value of an `any (not read)` visual property | Not interpreted by core. |

**FL-7 — Status aspect:**
- `status` is optional in the core.
- If present, every `status` element MUST have `"success": true`.
- An element with `"success": false`, missing `success`, or non-boolean `success` is invalid (the writer reported an incomplete document).

**FL-8 — Character encoding:**
- A document MUST be encoded as UTF-8 with no byte order mark (RFC 8259, section 8.1).
- The bytes MUST be well-formed UTF-8 (Unicode, table 3-7): overlong forms and encoded surrogates (`ED A0 80`) are invalid. UTF-16 and UTF-32 are invalid.
- A `\u` escape MUST NOT yield a lone surrogate: `"\uD800"` is invalid; the escape pair for D83D then DE00 is one character (U+1F600). The escape for 0041 and the literal `A` are the same character.
- Validators MUST inspect raw bytes to check this rule, and MUST check the first three bytes for a byte order mark before decoding.

**FL-9 — Numbers:**
- A JSON number denotes the IEEE 754 binary64 value nearest to its decimal text (RFC 8259, section 6). Every rule that reads a number reads that value.
- `100`, `100.0` and `1e2` are the same value. `7.0` is a whole number, so it is a valid `integer` cell and a valid `id`.
- Range checks apply to that value: `9007199254740993` reads as `9007199254740992`, which is outside the `long` range.
- A number with no finite binary64 value (`1e400`) MUST NOT appear in a numeric column or as an `id`, `s` or `t`.
- `-0` equals `0` for `id`, `s`, `t`, `integer` and `long` values and discrete map keys. A `double` cell MAY keep the sign.

**FL-10 — Nesting depth and size:**
- The top-level array sits at depth 1; a value inside an array or object at depth `d` sits at depth `d + 1`. No array or object MAY sit deeper than 64.
- No limit applies to file size, element count or string length.
- A validator that stops at a resource limit (memory, time) MUST report the limit, not that the document is invalid.
- A streaming validator MUST still check `FL-6` repeated keys; it needs the keys of the open objects only.

Non-normative file conventions:
- File extension: `.cx2`.
- Media type: none registered; servers send `application/json`.
- Conversion from CX1 is outside this specification.

```json
// Minimal valid document
[
  { "CXVersion": "2.0" },
  { "attributeDeclarations": [{ "nodes": { "name": { "d": "string" } } }] },
  { "nodes": [{ "id": 1, "v": { "name": "a" } }, { "id": 2 }] },
  { "edges": [{ "id": 1, "s": 1, "t": 2 }] }
]
```

### Aspects

| Aspect | Holds | Section |
| --- | --- | --- |
| `attributeDeclarations` | Column definitions for the three tables | 2 |
| `networkAttributes` | Network-level attribute values | 2 |
| `nodes` | Nodes, attribute values, and positions | 2 |
| `edges` | Edges and attribute values | 2 |
| `visualProperties` | Style defaults and mappings | 3 |
| `nodeBypasses`, `edgeBypasses` | Per-element style overrides | 3 |
| `visualEditorProperties` | Editor switches and view settings | 3 |
| `metaData`, `status` | Streaming metadata (optional in core; `FL-7` checks `status.success`) | 7 |

### Object shapes

**Descriptor** (no unknown keys):

| Key | Required | JSON type | Notes |
| --- | --- | --- | --- |
| `CXVersion` | yes | `string` | Matches `^2\.[0-9]+$` (e.g., `"2.0"`, `"2.1"`). |
| `hasFragments` | no | `boolean` | `true` is valid in core (not streamable, section 7), though repeated aspects remain invalid under `FL-3`. |

**`attributeDeclarations` element:**

| Key | Required | JSON type | Notes |
| --- | --- | --- | --- |
| `nodes`, `edges` | no | `object` | Map of column name → declaration |
| `networkAttributes` | no | `object` | Map of column name → network declaration |
| Any other key | no | `object` | Declarations for another aspect (not interpreted by core; a misspelled key like `node` is valid here, but any element referencing its columns fails `NW-4`). |

**Column declaration** (no unknown keys):

| Key | Required | JSON type | Notes |
| --- | --- | --- | --- |
| `d` | yes | `string` | One of the ten type names (`NW-5`). |
| `a` | no | non-empty `string` | Alias (`NW-9`). Invalid in `networkAttributes` (`NW-12`). |
| `v` | no | matches `d` | Default (`NW-11`). Invalid in `networkAttributes` (`NW-12`). |

**`networkAttributes` element:**
- JSON object mapping each network column name to a value matching its declared type.

**Node and edge** (no unknown keys):

| Key | Node | Edge | JSON type | Notes |
| --- | --- | --- | --- | --- |
| `id` | required | required | `integer` | `NW-1`, `NW-2` |
| `s`, `t` | invalid | required | `integer` | Source and target node IDs (`NW-3`) |
| `v` | optional | optional | `object` | Column key → value (alias if declared, else column name; `NW-10`) |
| `x`, `y`, `z` | optional | invalid | `number` | Coordinates (`NW-13`) |

**`visualProperties` element** (no unknown keys):

| Key | Required | JSON type | Notes |
| --- | --- | --- | --- |
| `default` | no | `object` | Keys `network`, `node`, `edge`; each maps property name → value |
| `nodeMapping`, `edgeMapping` | no | `object` | Map of property name → mapping |

**Mapping** (no unknown keys):

| Key | Required | JSON type | Notes |
| --- | --- | --- | --- |
| `type` | yes | `string` | `PASSTHROUGH`, `DISCRETE`, or `CONTINUOUS` |
| `definition.attribute` | yes | non-empty `string` | Full column name |
| `definition.type` | no | `string` | Column type name (see `ST-9`) |
| `definition.map` | discrete, continuous | `array` | Invalid on `PASSTHROUGH` |

- **Discrete map entry:** `{ "v": <scalar>, "vp": <property value> }` — both keys required, no unknown keys.
- **Continuous map entry** (no unknown keys):

| Keys | First range | Middle range | Last range | JSON types |
| --- | --- | --- | --- | --- |
| `min`, `minVPValue`, `includeMin` | `min` and `minVPValue` invalid | required | required | `number`, property value, `boolean` |
| `max`, `maxVPValue`, `includeMax` | required | required | `max` and `maxVPValue` invalid | `number`, property value, `boolean` |

**Bypass** (no unknown keys):

| Key | Required | JSON type | Notes |
| --- | --- | --- | --- |
| `id` | yes | `integer` | Target node or edge ID (`ST-10`) |
| `v` | yes | `object` | Map of property name → value |

**`visualEditorProperties` element** (no unknown keys):
- When present, the aspect MUST hold exactly one element (`FL-4`).
- The element MUST contain one required key, `properties` (an object holding the switches and view settings of `ST-12`; MAY be empty `{}`).

### Schema rule annotations

Every subschema of [`core.schema.json`](core.schema.json) that can fail names the rule a failure breaks:

- A subschema names its rule by ending its `description` with `(rule XX-n)`, e.g. `"At least two ranges (rule ST-8)."`.
- A subschema with no such description takes the rule of the nearest subschema that contains it.
- A `$defs` entry takes no rule from where it is referenced. Each one names its own.
- A schema error breaks the rule of the subschema whose keyword failed. Report it with that rule ID and the path of the failing value.
- An `additionalProperties` that rejects every key is written `{ "description": "... (rule XX-n).", "not": {} }`, not `false`, so it can carry a rule. `FL-5` for most objects, `NW-12` for network columns, `ST-1` for property names.
- One refinement: an `ST-1` error on a property name with another group's prefix (`NETWORK_`, `NODE_`, `COMPOUND_NODE_`, `EDGE_`) breaks `ST-2` instead.
- A failing `anyOf` or `oneOf` breaks its own rule. A validator MAY also report the errors of one branch; which branch is not specified.

`tools/schema-rules.mjs` checks that every subschema with a failing keyword has a rule and that each rule is defined on this page.

### What the schema does not check

[`core.schema.json`](core.schema.json) enforces JSON shape, allowed property names, defaults/bypasses/mapping value types, and declared defaults. Validators MUST additionally check in code:
- `NW-1` to `NW-4`, `NW-6` (for element values), `NW-9`, `NW-10`
- `ST-7`, `ST-8`, `ST-10`
- `FL-1` for text that is not JSON, `FL-3`, `FL-8`, `FL-10`, and duplicate JSON keys (`FL-6`)

---

## 5. Unknown aspects

**UA-1 — Preserving unknown aspects:**
- Any aspect name not defined in this specification is valid if its array contains only JSON objects (any keys and values; an empty array `[]` is valid).
- Scalar, `null`, or array elements inside an unknown aspect are invalid (enforced by the schema).
- Importers MUST preserve unknown aspects; exporters MUST write them back unchanged.
- **Exporter advice:**
  - SHOULD give all elements of a given unknown aspect the same keys.
  - Third-party extensions SHOULD prefix their aspect and column names (existing prefixes: `cy`, `cyWeb`, `HCX::`).
- Unknown aspects are the only extension mechanism; core objects do not accept extra keys (`FL-5`).

---

## 6. Exporters and importers

**EX-1 — Exporter validity:**
- An exporter MUST write a valid document.
- **Exporter advice:** SHOULD also write `metaData` and `status` in streamable order (section 7), as NDEx and Cytoscape Desktop require them.

**EX-2 — Importer acceptance:**
- An importer MUST accept every valid document and MUST NOT reject a valid document as invalid.
- A missing `status` or `metaData` aspect, a `CXVersion` other than `"2.0"`, aspect order and key order are not grounds to refuse a valid document.
- An importer that cannot hold some valid content MUST still accept the document and MUST report each part it did not keep (`EX-3`).
- Appendix A lists tools that refuse valid documents. Each such refusal breaks this rule; the appendix records behaviour, it does not permit it.

### The import model

An importer reads a document into the model below. The model names what a document means; an importer MAY store it in any form. "Keep" in `EX-3` to `EX-5` means the model part survives into the importer's output.

| Part | Holds |
| --- | --- |
| Version | The `CXVersion` string. |
| Columns | Per table (network, node, edge): full column name, type, and for node and edge columns the default if declared. Aliases are spelling, not model. |
| Other declarations | Every key of the `attributeDeclarations` element other than `nodes`, `edges` and `networkAttributes`, with its value (`FL-6`). |
| Nodes | `id`; `x`, `y`, `z` when present; one cell per column that holds a non-`null` value. |
| Edges | `id`, `s`, `t`; one cell per column that holds a non-`null` value. |
| Network row | One cell per network column that holds a non-`null` value. |
| Style | Group defaults; node and edge mappings (property, `type`, `attribute`, `definition.type` if present, map entries); node and edge bypasses by element `id`; the `visualEditorProperties` `properties` object. |
| Unknown aspects | Per aspect name, its elements in document order, each a JSON value (`UA-1`). |

Not in the model: `metaData`, `status`, `hasFragments`, aspect order, key order, alias choice, whitespace, the spelling of numbers (`FL-9`), and `null` against an absent key (`NW-7`).

**EX-3 — What an importer keeps:**
- An importer MUST keep every model part above, with these exceptions:
  - It MAY drop the view settings of `ST-12` (`NETWORK_CENTER_X_LOCATION`, `NETWORK_CENTER_Y_LOCATION`, `NETWORK_SCALE_FACTOR`, `tableDisplayConfiguration`).
  - It MAY drop a part it cannot hold, and MUST then report each dropped part (`EX-2`). A silent drop breaks this rule.
- An importer MUST keep a style value that an editor switch overrides (`ST-12`), and every visual property value whose type is "any (not read)".
- An importer SHOULD keep node and edge order.

**EX-4 — Absent values and defaults on import:**
- A `null` cell and an absent key are the same: the element has no value in that column (`NW-7`). An importer MUST NOT store `0`, `false`, `""` or any other value for it.
- The resolved value of a cell is its value when present, else the column default when declared, else no value (`NW-11`).
- An importer MUST NOT treat a falsy default (`0`, `false`, `""`) as no default.
- An importer SHOULD keep a default as a column default rather than copy it into each element.
- An absent editor switch resolves to its default in the `ST-12` table.

**EX-5 — Round-trip invariants:**
- Let `M` be the model an importer reads from a valid document `D`, `D'` the document its exporter writes from `M`, and `M'` the model read from `D'`.
- `D'` MUST be valid (`EX-1`).
- `M'` MUST equal `M` part by part, compared as below:

| Part | Equal when |
| --- | --- |
| Version | Same string. |
| Columns | Same names and types per table; same default, or both without one. |
| Nodes, edges | Same set of `id`s; per `id`, same `s` and `t`, same coordinates, same resolved value in every column. |
| Network row | Same value in every column. |
| Values | JSON value equality: numbers by value (`FL-9`, `-0` equals `0`), objects by key set and value, arrays element by element in order. |
| Style | Same defaults per group; same mappings per property, with `CONTINUOUS` ranges in order and `DISCRETE` entries compared as a set keyed by `v`; same bypasses per element `id`; same `properties`, an absent switch equal to its default. |
| Unknown aspects | Same aspect names; per name, the same elements in the same order. |
| Other declarations | Same keys and values. |

- Parts an importer dropped under `EX-3` and reported are left out of the comparison.
- A round trip need not keep: key order, aspect order, number spelling, alias choice, `null` against absent, `metaData`, `status`, `hasFragments`.

**Importer conformance run:**
- Inputs: every case whose core result is `valid`, in every manifest (`conformance/core`, `streamable`, `extensions/hcx`, `extensions/custom-graphics`, `real`).
- Per case: the importer under test reads the case and its exporter writes `D'`. The run fails the case when the importer refuses it (`EX-2`), when `D'` is invalid (`EX-1`), or when the model read from `D'` differs from the model read from the case (`EX-5`).
- The run reads both models with its own reader, so an importer is tested through its exported text, in any language.

Importer policy on invalid or edge-case inputs is implementation-defined. Recommendations:

| Case | Recommendation |
| --- | --- |
| `null` table cell | Treat as absent (`NW-7`); never substitute `0`, `false`, or `""`. |
| Unknown visual property | Preserve and report it; never drop silently. |
| Incomplete node coordinates (`x` without `y`, `y` without `x`, or `z` without both) | Treat missing coordinates as `0` and report it. |
| Column named `id` converted to a flat record (e.g., Cytoscape.js `data`) | Keep element `id` as the record's `id`; store the column under another documented key instead of dropping it. |

---

## 7. Streamable documents

A streamable document is a valid CX2 document that a reader can process in one pass without buffering the entire file. Streamability is evaluated separately from core validity.

[`streamable.md`](streamable.md) defines the streamable rules (`SD-1` to `SD-7`):
- `status` — exactly one element, placed last in the document.
- `metaData` — placement, element structure, and matching element counts.
- Declarations before use — `attributeDeclarations` precedes data aspects.
- No fragments — no data aspect split across multiple entries.
- Consistent positions — either all nodes have `x` and `y`, or none do.

In the core, `metaData` and `status` are optional (except `FL-7`, which rejects a failing `status`). Note that `streamable.md` permits a second `metaData` entry, which core-only validators reject under `FL-3`.

---

## 8. Extensions

An extension defines rules for content the core does not interpret. Breaking an extension rule does not make a document invalid CX2.

### Reporting an extension result

A validator reports each extension it implements as its own result, beside the core result:

| Extension | Result field | Values |
| --- | --- | --- |
| HCX | `hcx` | `valid`, `invalid`, `not-hcx` (no HCX rule applies, `HCX-1`) |
| Custom graphics | `customGraphics` | `valid`, `invalid`, `none` (the document holds no custom graphics value) |

- A validator that implements an extension runs it on every document. No option turns it on: the extension's own trigger (`HCX-1`, `custom-graphics.md` section 2) decides whether it applies.
- The extension result is `invalid` when a diagnostic of that extension has severity `error`, and `valid` otherwise.
- Extension diagnostics sit in the same list as core diagnostics. Their rule prefix (`HCX-`, `CG-`) names the extension.
- An extension `error` leaves the core result unchanged. A caller that reads only the core result does not see extension errors.
- The core result never changes an extension result. An extension runs on an invalid CX2 document too; its result then describes only the parts it could read.
- When the text is not JSON (`FL-1`) or its top level is not an array, every extension result is its not-applicable value (`not-hcx`, `none`).
- The conformance manifests use these values: `expect` in `conformance/extensions/hcx/` and `conformance/extensions/custom-graphics/`, and the `hcx` and `customGraphics` keys in `conformance/real/`.

Each extension specification has four parts:
1. Purpose
2. How a document declares use of the extension
3. Normative extension rules
4. What a core-only tool sees

| Extension | Covers | Status |
| --- | --- | --- |
| [HCX](extensions/hcx.md) | `ndexSchema`, `HCX::` columns, root node | Written |
| [Custom graphics](extensions/custom-graphics.md) | `properties` for chart/image kinds, passthrough strings | Draft |
| `cyWebVisualStyles` | Multiple named styles and active style | Planned |
| `tableVisualProperties` | Column styles | Planned |
| `cySubNetworks` | Subnetwork IDs | Planned |

Other aspects observed in real files with no extension page planned: `cyTableColumn`, `cyHiddenAttributes`, `filterWidgets`, `cyGroups`.

---

## 9. Appendix A: Reader limits

Valid core documents that existing tools reject or alter (probed via the listed conformance case or verified from tool source). A tool that rejects a row's document breaks `EX-2`. A tool that drops or changes a model part without reporting it breaks `EX-3` or `EX-5`. The table records behaviour; it does not permit it.

| Valid document | Tool | Behavior | Case |
| --- | --- | --- | --- |
| No `status` aspect | NDEx, Desktop, Cytoscape Web; `cx2` TypeScript package (2026-12-07) | Reject | `S5` |
| No `metaData` aspect | Cytoscape Web | Rejects (NDEx generates its own) | `M1` |
| `attributeDeclarations` after an aspect that uses it | NDEx, Desktop | NDEx rejects; Desktop crashes | `O1` |
| Nodes with no `attributeDeclarations` | Desktop | `NullPointerException` | `X-DECL-ABSENT` |
| `CXVersion` `"2.1"` (or any `2.x` other than `"2.0"`) | Desktop, Cytoscape Web | Desktop file filter rejects; Web rejects | `S3-VERSION` |
| Node or edge column named `id` | `cx2` TypeScript package (2026-12-03) | Rejects (pending change) | `N3`, `E6` |
| `EDGE_STACKING`, `COMPOUND_NODE_SHAPE`, `EDGE_CONTROL_POINTS`, `EDGE_LABEL_POSITION` | Cytoscape Web | Drops silently | — |
| Descriptor key before `CXVersion` | Desktop | File filter rejects | `X-DESCRIPTOR-ORDER` |
| More than 400 characters before opening `[` | Desktop | Rejects | `X-LEADING-TEXT` |
| Two column names differing only by case | Desktop, Cytoscape Web, `ndex2` | Merges into first (data loss); Desktop rejects if types differ | `CW4`, `CW4-TYPE` |
| Falsy default (`0`, `false`, `""`) | Desktop, `ndex2` | Drops default | `X-DEFAULT-FALSY` |
| Mixed positioned and unpositioned nodes | NDEx, Desktop | NDEx rejects; Desktop places at `0, 0` and exports `x: 0, y: 0` | `N4` |
| `SUID` column | Desktop | Overwrites with internal SUIDs; omits on export | — |
| Network `selected` column | Desktop | Drops value | — |
| Node `represents`, edge `name`, any `shared name`, `shared interaction` | Desktop | Imports values, drops on export | — |
| Network `name`, `description`, or `version` not `string` | NDEx | `ClassCastException` on upload | `X-NAME-NOT-STRING` |
| Node `name` not `string`; `represents` or `alias` not `string` / `list_of_string` | NDEx | Not indexed for node search | — |
| `nodeSizeLocked` on with width & height mappings | Desktop | Exports both mappings | `EX6` |
| `tableDisplayConfiguration` | Desktop | Ignores and drops on export | — |

Notes on tool behavior for invalid or legacy inputs:
- **NDEx `null` conversion:** NDEx converts CX1 `NaN`/`Infinity` to `null` (`AttributeDeclaredAspect.java`, `convertSingleAttributeValue`) and reads `null` as absent (`NW-7`).
- **NDEx alias fallback:** On read, NDEx accepts either the column name or its alias and keeps the alias value when both appear (`AttributeDeclaredAspect.java`, `replaceShortenedName`).
- **Desktop integer overflow:** Desktop imports `integer` `3000000000` and exports `-1294967296` (invalid under `NW-6`, case `A1-RANGE`).
- **Unknown aspect non-objects:** NDEx and Desktop (`CXReader.java`) silently skip scalar/`null` elements in unknown aspects and fail early on array elements (`UA-1`).
- **Empty `visualEditorProperties`:** Cytoscape Web throws a `TypeError` on an empty `visualEditorProperties` array (`extractor.ts:210-211`) or an element missing `properties` (`:257`).

---

## Appendix B: Desktop fallback values

For reference only (`ST-11`). Incomplete — values come from Cytoscape Desktop's lexicon (`BasicVisualLexicon.java` in `cytoscape-api`, `DVisualLexicon.java` in `cytoscape-impl`), mapped to CX2 names:

- `EDGE_STACKING`: `AUTO_BEND`
- `COMPOUND_NODE_SHAPE`: `ROUND_RECTANGLE`
