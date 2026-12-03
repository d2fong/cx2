# CX2 core format

Draft, 2026-12-03. Not reviewed. This file and the schema are the whole core: an importer, exporter or
validator needs no other page. [`core-decisions.md`](core-decisions.md)
records the rulings, the files checked and what is not verified. It adds no
rule.

The JSON shape is in [`core.schema.json`](core.schema.json) (JSON Schema
2020-12).

## 1. Scope and terms

This document states what a correct CX2 document is. It is for an engineer
writing an exporter or an importer.

| Term | Meaning |
| --- | --- |
| Document | One CX2 file. |
| Valid | The document meets every rule in sections 2 to 5. |
| Invalid | The document breaks one or more of those rules. There are no warnings and no severities. |
| Exporter | A program that writes a document. |
| Importer | A program that reads a document. |
| Streamable | A separate property of a valid document (section 7). |
| Extension | A named convention on top of the core (section 8). A document is valid CX2 and, separately, valid for an extension or not. |

MUST states validity. SHOULD is advice to an exporter. Advice to an importer
is marked as advice.

A rule has a number (`NW-4`). A diagnostic code can cite it.

A document holds one network. A Cytoscape collection, several networks that
share nodes, is outside the core. `cySubNetworks` and `cartesianLayout` are
unknown aspects here: kept by an importer, not read by the core (UA-1).

### Four ideas

The rules of sections 2 and 3 apply four ideas.

1. **Every reference resolves.** An edge names nodes. A bypass names an
   element. An alias names one column.
2. **Every value matches its type.** An attribute value, a declared default,
   a visual property value in a default, a mapping or a bypass.
3. **Nothing is stated twice.** Ids, column names, aspects, discrete keys,
   and a column's value on one element.
4. **A visual property belongs to one of network, node or edge.**

## 2. The network

A network has nodes, edges and three tables of attributes: one for nodes, one
for edges, one for the network itself. A table has columns. A node or an edge
has at most one value per column of its table. The network has at most one
value per column of the network table.

### Nodes and edges

**NW-1.** Each node has an id. No two nodes share an id. An id is an integer
from -(2^53 - 1) to 2^53 - 1, the range of a `long` value. The same range
holds for an edge id, an edge's `s` and `t`, and a bypass `id`.

**NW-2.** Each edge has an id. No two edges share an id. A node and an edge
may share an id.

**NW-3.** Each edge has a source and a target. Each is a node of the network.
An edge may join a node to itself. Two edges may join the same two nodes.

```json
{ "nodes": [{ "id": 1 }, { "id": 2 }] },
{ "edges": [{ "id": 1, "s": 1, "t": 2 }, { "id": 2, "s": 2, "t": 2 }] }
```

Invalid: `{ "id": 3, "s": 1, "t": 9 }`. No node has id 9.

### Columns and types

**NW-4.** Every value belongs to a declared column. A column is declared with
a name and a type. A document with no attribute values needs no declaration.

- A type is never inferred from a value.
- A declared column may have no values.

**NW-5.** A column has one of ten types.

| Type | A value is |
| --- | --- |
| `string` | Text. |
| `integer` | A whole number from −2,147,483,648 to 2,147,483,647. |
| `long` | A whole number from −(2^53 − 1) to 2^53 − 1. |
| `double` | A finite number. NaN and Infinity have no representation. |
| `boolean` | True or false. |
| `list_of_string`, `list_of_integer`, `list_of_long`, `list_of_double`, `list_of_boolean` | A list of values of the one type. |

No other type name is valid. `float` is not a type name.

**NW-6.** A value matches its column's type.

- A number in an `integer` or `long` column is whole. `1.5` is invalid.
- A number is not a string. `"7"` in an `integer` column is invalid.
- A list is flat and holds values of its one type. An empty list is valid.

| Column type | Valid | Invalid |
| --- | --- | --- |
| `integer` | `7` | `1.5`, `"7"`, `3000000000` |
| `long` | `3000000000` | `9007199254740993` |
| `double` | `0.25`, `3` | `"NaN"` |
| `list_of_string` | `[]`, `["a", "b"]` | `["a", 1]`, `[["a"]]`, `["a", null]` |

**NW-7.** A null table cell or network attribute states "no value". It reads
as if the key were absent. Null is invalid as a declared default, a list
element and a visual property value.

- An exporter SHOULD omit the key and not write null.
- A null cell in a column with a default has the default (NW-11).
- NDEx writes null where a CX1 value was NaN or Infinity, and reads null as no value (`AttributeDeclaredAspect.java`, `convertSingleAttributeValue`, `processAttributeValue`).
- Valid: `{ "id": 1, "v": { "score": null } }`. Invalid: `{ "id": 1, "v": { "tags": ["a", null] } }`.

A list cannot have a gap. Three workarounds: drop the element, agree on a
sentinel value, or use `list_of_string`.

**NW-8.** Column names are case-sensitive. `score` and `Score` are two
columns. Within one table no two columns share a name. An exporter SHOULD
avoid names that differ only by case (appendix A).

### Aliases

A node or edge column may have an alias: a second, shorter name that elements
use in place of the column name.

**NW-9.** Within one table, a column name or alias names exactly one column.
An alias cannot equal another column's name or alias. An alias equal to its
own column's name is valid.

```json
"nodes": { "name": { "d": "string", "a": "n" }, "score": { "d": "double", "a": "s" } }
```

Invalid: `"score": { "d": "double", "a": "name" }`. `name` then names two
columns.

**NW-10.** An element gives a column that has an alias under the alias. The
column name is invalid as a key in `v`.

With the declaration above:

- Valid: `{ "id": 1, "v": { "n": "a" } }`.
- Invalid: `{ "id": 1, "v": { "name": "a" } }`.
- Invalid: `{ "id": 1, "v": { "name": "a", "n": "b" } }`.

A mapping still names the column by its name ("Mappings"). NDEx reads a value
under either key, and keeps the alias value when both are present
(`AttributeDeclaredAspect.java`, `replaceShortenedName`).

### Defaults

A node or edge column may have a default.

**NW-11.** A default matches its column's type (NW-6, NW-7). An element that
omits the column has the default as its value.

- `0`, `false` and `""` are ordinary defaults.
- A column with a default cannot hold "no value" on any element.

```json
"nodes": { "weight": { "d": "integer", "v": 0 } }
```

Node `{ "id": 1 }` has weight 0.

### Network attributes

**NW-12.** A network column has a name and a type only. It has no alias and
no default.

### Positions

**NW-13.** A position is optional per node. A node has `x` and `y`, each a
finite number, or neither. `z` is optional on a node that has `x` and `y`.

- Some nodes may have a position while others have none. Such a document is not streamable (`streamable.md`, SD-7).
- `x` without `y`, `y` without `x`, and `z` without both are invalid.
- A node without `x` and `y` has no position. It is not at 0,0.
- `x` grows to the right. `y` grows downward.
- The unit is the unit of the size properties. A node at `x` 100 with `NODE_WIDTH` 40 spans 80 to 120.
- The core does not define the direction or use of `z`.

### Reserved names

**NW-14.** The names in this table are reserved. A declaration of one with
another type is invalid. A document need not declare them.

| Table | Name | Type | A tool that cannot load another type |
| --- | --- | --- | --- |
| Network | `name` | `string` | NDEx, Desktop |
| Network | `description`, `version` | `string` | NDEx |
| Network | `shared name` | `string` | Desktop |
| Node, edge | `name`, `shared name` | `string` | Desktop |
| Node, edge | `selected` | `boolean` | Desktop |
| Edge | `interaction`, `shared interaction` | `string` | Desktop |

- A name is reserved when another type stops NDEx or Desktop loading the document.
- The rule reads the column name, not the alias.
- The core reserves no other column name. Any other name is an ordinary column, with any of the ten types.

A column named `id` is an ordinary column. The element id is a key of the
node or edge; the column is a key of `v`. The two never collide in a document.

These names are ordinary columns: each tool loads the document with any type.
An exporter SHOULD follow this table. Appendix A states what each tool does.

| Table | Name | Tool | An exporter SHOULD |
| --- | --- | --- | --- |
| Node, edge, network | `SUID` | Desktop | Not write it. Desktop replaces every value with its own. |
| Network | `selected` | Desktop | Not write it. Desktop drops the value. |
| Node | `represents`, `alias` | NDEx search | Declare `string` or `list_of_string`. |

Names an extension owns carry the extension's prefix (`HCX::isRoot`). The
extension's page states their types (section 8). In the core they are
ordinary columns.

## 3. The style

A style states how each node, each edge and the network are drawn. It gives
values to visual properties in three ways: a default, a mapping from a
column, and a bypass on one element.

### Visual properties

**ST-1.** Visual property names are closed. A name that is not in the table
below is invalid.

**ST-2.** A visual property belongs to one group: network, node or edge. A
node property appears only in the node default, a node mapping or a node
bypass. An edge property likewise. A network property appears only in the
network default.

Mappings: P is passthrough, D is discrete, C is continuous. `<i>` is a slot
from 1 to 9.

| Name | Group | Value type | Mappings |
| --- | --- | --- | --- |
| `NETWORK_BACKGROUND_COLOR` | network | colour | none |
| `NODE_SHAPE` | node | node shape | P, D, C |
| `NODE_BACKGROUND_COLOR` | node | colour | P, D, C |
| `NODE_BORDER_COLOR` | node | colour | P, D, C |
| `NODE_LABEL_COLOR` | node | colour | P, D, C |
| `NODE_LABEL_BACKGROUND_COLOR` | node | colour | P, D, C |
| `NODE_WIDTH` | node | number above 0 | P, D, C |
| `NODE_HEIGHT` | node | number above 0 | P, D, C |
| `NODE_BACKGROUND_OPACITY` | node | number, 0 to 1 | P, D, C |
| `NODE_BORDER_OPACITY` | node | number, 0 to 1 | P, D, C |
| `NODE_LABEL_OPACITY` | node | number, 0 to 1 | P, D, C |
| `NODE_VISIBILITY` | node | visibility | P, D, C |
| `NODE_BORDER_STYLE` | node | border style | P, D, C |
| `NODE_BORDER_WIDTH` | node | number, 0 or more | P, D, C |
| `NODE_LABEL` | node | string | P, D, C |
| `NODE_LABEL_FONT_SIZE` | node | whole number above 0 | P, D, C |
| `NODE_LABEL_FONT_FACE` | node | font face | P, D |
| `NODE_LABEL_POSITION` | node | label position | P, D |
| `NODE_LABEL_ROTATION` | node | number | P, D, C |
| `NODE_LABEL_MAX_WIDTH` | node | number above 0 | P, D, C |
| `NODE_Z_LOCATION` | node | any (not read) | P, D, C |
| `NODE_SELECTED_PAINT` | node | colour | P, D, C |
| `NODE_CUSTOMGRAPHICS_<i>` | node | custom graphics | P, D |
| `NODE_CUSTOMGRAPHICS_POSITION_<i>` | node | custom graphics position | P, D, C |
| `NODE_CUSTOMGRAPHICS_SIZE_<i>` | node | number, 0 or more | P, D, C |
| `COMPOUND_NODE_PADDING` | node | any (not read) | P, D, C |
| `COMPOUND_NODE_SHAPE` | node | compound node shape | P, D, C |
| `NODE_LABEL_BACKGROUND_OPACITY` | node | number, 0 to 1 | P, D, C |
| `NODE_LABEL_BACKGROUND_SHAPE` | node | any (not read) | P, D, C |
| `NODE_SELECTED` | node | boolean | P, D |
| `NODE_X_LOCATION` | node | any (not read) | P, D, C |
| `NODE_Y_LOCATION` | node | any (not read) | P, D, C |
| `NODE_IMAGE_<i>` | node | string | P, D, C |
| `NODE_IMAGE_<i>_POSITION` | node | image position | P, D |
| `NODE_IMAGE_<i>_SIZE` | node | image size | P, D |
| `EDGE_WIDTH` | edge | number above 0 | P, D, C |
| `EDGE_LINE_COLOR` | edge | colour | P, D, C |
| `EDGE_SOURCE_ARROW_COLOR` | edge | colour | P, D, C |
| `EDGE_TARGET_ARROW_COLOR` | edge | colour | P, D, C |
| `EDGE_LABEL_COLOR` | edge | colour | P, D, C |
| `EDGE_LABEL_BACKGROUND_COLOR` | edge | colour | P, D, C |
| `EDGE_OPACITY` | edge | number, 0 to 1 | P, D, C |
| `EDGE_LABEL_OPACITY` | edge | number, 0 to 1 | P, D, C |
| `EDGE_CURVE_STYLE` | edge | curve style | P, D, C |
| `EDGE_LINE_STYLE` | edge | line style | P, D, C |
| `EDGE_SOURCE_ARROW_SHAPE` | edge | arrow shape | P, D, C |
| `EDGE_TARGET_ARROW_SHAPE` | edge | arrow shape | P, D, C |
| `EDGE_SOURCE_ARROW_FILL` | edge | arrow fill | P, D, C |
| `EDGE_TARGET_ARROW_FILL` | edge | arrow fill | P, D, C |
| `EDGE_SOURCE_ARROW_SIZE` | edge | number, 0 or more | P, D, C |
| `EDGE_TARGET_ARROW_SIZE` | edge | number, 0 or more | P, D, C |
| `EDGE_VISIBILITY` | edge | visibility | P, D, C |
| `EDGE_LABEL` | edge | string | P, D, C |
| `EDGE_LABEL_FONT_SIZE` | edge | whole number above 0 | P, D, C |
| `EDGE_LABEL_FONT_FACE` | edge | font face | P, D |
| `EDGE_LABEL_ROTATION` | edge | number | P, D, C |
| `EDGE_LABEL_MAX_WIDTH` | edge | number above 0 | P, D, C |
| `EDGE_Z_LOCATION` | edge | number | P, D, C |
| `EDGE_SELECTED_PAINT` | edge | any (not read) | P, D, C |
| `EDGE_CONTROL_POINTS` | edge | control points | P, D |
| `EDGE_CURVED` | edge | boolean | P, D |
| `EDGE_LABEL_AUTOROTATE` | edge | boolean | P, D |
| `EDGE_LABEL_BACKGROUND_OPACITY` | edge | number, 0 to 1 | P, D, C |
| `EDGE_LABEL_BACKGROUND_SHAPE` | edge | any (not read) | P, D, C |
| `EDGE_LABEL_POSITION` | edge | edge label position | P, D |
| `EDGE_SELECTED` | edge | any (not read) | P, D, C |
| `EDGE_SOURCE_ARROW_SELECTED_PAINT` | edge | colour | P, D, C |
| `EDGE_TARGET_ARROW_SELECTED_PAINT` | edge | colour | P, D, C |
| `EDGE_STACKING` | edge | edge stacking | P, D, C |
| `EDGE_STACKING_DENSITY` | edge | number | P, D, C |
| `EDGE_STROKE_SELECTED_PAINT` | edge | colour | P, D, C |
| `EDGE_TOOLTIP` | edge | string | P, D, C |
| `EDGE_Z_ORDER` | edge | number | P, D, C |

- The table holds every name in 43 files written by real tools or kept as fixtures by the `cx2` TypeScript package: 118 names with the slots written out.
- A value type "any (not read)" takes any non-null value. Real NDEx files hold strings such as `"10.0"` and `"false"` there.
- The table is not checked against Cytoscape Desktop's full property list (`core-decisions.md`, "Not verified").

### Value types

**ST-3.** Every visual property value matches the property's value type. This
holds in a default, in a mapping and in a bypass.

| Value type | A value is |
| --- | --- |
| colour | A string `#RRGGBB`: six hex digits, either case. |
| number | A finite number. A string such as `"10.0"` is invalid. |
| number above 0; number, 0 or more; number, 0 to 1 | A number in that range. |
| whole number above 0 | A whole number in that range. |
| string | A string. |
| boolean | `true` or `false`. `"true"` is invalid. |
| any (not read) | Any non-null value. The core does not read the property. Real NDEx files hold strings such as `"10.0"` and `"false"` here. |
| node shape | `rectangle`, `diamond`, `ellipse`, `hexagon`, `octagon`, `parallelogram`, `round-rectangle`, `triangle`, `vee` |
| line style | `solid`, `dotted`, `dashed` |
| border style | `solid`, `dotted`, `dashed`, `double` |
| arrow shape | `triangle`, `circle`, `diamond`, `square`, `tee`, `arrow`, `triangle-cross`, `open_circle`, `open_diamond`, `open_square`, `open_delta`, `cross_open_delta`, `none` |
| arrow fill | `filled`, `hollow` |
| curve style | `straight`, `segments`, `bezier`, `unbundled-bezier` |
| visibility | `element`, `none` |
| edge stacking | `AUTO_BEND`, `HAYSTACK` |
| compound node shape | `RECTANGLE`, `ROUND_RECTANGLE`, `TRIANGLE`, `PARALLELOGRAM`, `DIAMOND`, `ELLIPSE`, `HEXAGON`, `OCTAGON`, `VEE`. Upper case with underscores: `round-rectangle` is invalid here. |
| control points | An array of objects, below. An empty array is valid. |
| font face, label position, custom graphics, custom graphics position, image size, image position, edge label position | An object, below. |

Enum values are closed. A new value needs a change to this document.

**Font face.**

| Key | Required | Value |
| --- | --- | --- |
| `FONT_FAMILY` | yes | `serif`, `sans-serif`, `monospace` |
| `FONT_STYLE` | yes | `normal`, `italic` |
| `FONT_WEIGHT` | yes | `normal`, `bold` |
| `FONT_NAME` | no | Any string. A renderer may ignore it. |

**Label position.** All seven keys are required.

| Key | Value |
| --- | --- |
| `HORIZONTAL_ALIGN`, `HORIZONTAL_ANCHOR`, `JUSTIFICATION` | `left`, `center`, `right` |
| `VERTICAL_ALIGN`, `VERTICAL_ANCHOR` | `top`, `center`, `bottom` |
| `MARGIN_X`, `MARGIN_Y` | A number |

**Custom graphics.** The core defines the outer shape only. Each chart
type's `properties` goes on its own page (section 8).

| Key | Required | Value |
| --- | --- | --- |
| `type` | yes | `chart`, `image` |
| `name` | yes | A string that names the chart or image kind |
| `properties` | yes | An object. The core does not read it. |

**Image size.** Both keys are required. Any other key is invalid.

| Key | Value |
| --- | --- |
| `WIDTH`, `HEIGHT` | A number, 0 or more |

**Image position.** All six keys are required. Any other key is invalid.

| Key | Value |
| --- | --- |
| `HORIZONTAL_ALIGN`, `HORIZONTAL_ANCHOR` | `left`, `center`, `right` |
| `VERTICAL_ALIGN`, `VERTICAL_ANCHOR` | `top`, `center`, `bottom` |
| `MARGIN_X`, `MARGIN_Y` | A number |

**Edge label position.** All five keys are required. Any other key is invalid.

| Key | Value |
| --- | --- |
| `JUSTIFICATION` | `left`, `center`, `right` |
| `MARGIN_X`, `MARGIN_Y` | A number |
| `EDGE_ANCHOR`, `LABEL_ANCHOR` | `C`, `N`, `NE`, `E`, `SE`, `S`, `SW`, `W`, `NW` |

**Control points.** Each array element has all three keys. Any other key is invalid.

| Key | Value |
| --- | --- |
| `sin` | A number. It holds the cosine of the handle angle. |
| `cos` | A number. It holds the sine of the handle angle. |
| `ratio` | A number. |

The `sin` and `cos` names are swapped relative to their content. Desktop
writes a handle as cosine, sine, ratio (`HandleImpl.java:212-216`) and the
NDEx object model reads field 0 into `sin` (`EdgeControlPoint.java:30-35`).
Desktop writes both in -1 to 1 and `ratio` at 0 or more. No reader checks a
range, and this document states none.

**Custom graphics position.** All five keys are required.

| Key | Value |
| --- | --- |
| `JUSTIFICATION` | `left`, `center`, `right` |
| `MARGIN_X`, `MARGIN_Y` | A number |
| `ENTITY_ANCHOR`, `GRAPHICS_ANCHOR` | `C`, `N`, `NE`, `E`, `SE`, `S`, `SW`, `W`, `NW` |

### Defaults

A default gives one value to a property for the whole group.

```json
"default": { "node": { "NODE_WIDTH": 40, "NODE_BACKGROUND_COLOR": "#89D0F5" } }
```

Invalid: `"NODE_WIDTH": "40"` (ST-3), `"NODE_GLOW": 1` (ST-1),
`"EDGE_WIDTH": 2` in the node default (ST-2).

### Mappings

A mapping computes a node or edge property from one column of that element's
table. It names the column by its name, not its alias.

**ST-4.** A mapping has one of three types: passthrough, discrete,
continuous. No other type is valid.

**ST-5.** A property takes only the mapping types its table row lists. A
network property takes no mapping.

**ST-6.** A passthrough mapping uses the element's value as the property
value. It has no map.

**ST-7.** A discrete mapping lists pairs of a column value and a property
value. It lists each column value once. Each property value matches the
property's value type (ST-3).

```json
"NODE_SHAPE": { "type": "DISCRETE", "definition": { "attribute": "kind",
  "map": [{ "v": "gene", "vp": "ellipse" }, { "v": "drug", "vp": "diamond" }] } }
```

**ST-8.** A continuous mapping lists ranges. The ranges cover every number
exactly once.

- A continuous mapping has at least two ranges.
- The ranges are in ascending order.
- The first range has no lower bound. The last range has no upper bound.
- Every other range has both bounds, and its lower bound is not above its upper bound.
- A range's upper bound equals the next range's lower bound. A gap or an overlap is invalid.
- Every number has exactly one value. At a shared bound:
  - One neighbour includes it: valid.
  - Both include it and give it the same value: valid.
  - Both include it and give it different values: invalid.
  - Neither includes it: invalid. The bound has no value.
- Each bound carries a property value that matches the property's value type (ST-3).

```json
"map": [
  { "max": 0, "maxVPValue": 10, "includeMax": false },
  { "min": 0, "max": 5, "minVPValue": 10, "maxVPValue": 60, "includeMin": true, "includeMax": true },
  { "min": 5, "minVPValue": 60, "includeMin": false }
]
```

Valid: the same map with `"includeMin": true` on the last range. Both
neighbours include 5 and both give it 60.

Invalid: that map with `"minVPValue": 70` on the last range. 5 then has two
values.

**ST-9.** A style that does not fit the data is valid. A mapping that does
not apply leaves the default in force. This is defined behaviour, not an
error.

| Case | Result |
| --- | --- |
| The mapping's column is not declared | The mapping applies to no element. |
| The mapping states a column type that differs from the declared type | The mapping applies to no element. |
| A continuous mapping reads a column that is not `integer`, `long` or `double` | The mapping applies to no element. |
| A passthrough mapping reads a column whose type the property cannot take | The mapping applies to no element. |
| An element has no value in the column | The mapping does not apply to that element. |
| A discrete mapping lists no pair for the element's value | The mapping does not apply to that element. |

**Passthrough column types.** A passthrough mapping applies when the column's
type is one the property's value type reads.

| Value type of the property | Column types it reads | Applies to an element when |
| --- | --- | --- |
| string | Any of the ten | Always. The value is written as text. |
| number, and each ranged number | `integer`, `long`, `double` | The value is in the property's range. |
| boolean | `boolean` | Always. |
| colour, and each enum | `string` | The value is a valid colour or enum value. |
| custom graphics | `string` | The value names an image. [`extensions/custom-graphics.md`](extensions/custom-graphics.md), "Passthrough columns", lists the forms. |
| Any other object value type, control points | None | Never. |
| any (not read) | Any | The core does not read the property. |

### Bypasses

A bypass gives one property value to one node or one edge.

**ST-10.** A bypass names a node or an edge that exists. Its values match
their value types (ST-3) and its properties belong to its group (ST-2).

### Precedence

**ST-11.** For one element and one property, the value is the first of:

1. The element's bypass.
2. The mapping, if it applies to the element (ST-9).
3. The default.
4. A fallback value that the renderer chooses.

The `default` block holds what the author set. A fallback value applies only
to a property the block does not name. Fallback values are not part of the
format: two renderers may draw a sparse style differently. A document that
must look the same everywhere sets every property it relies on. Appendix B
lists Desktop's fallback values for reference.

### Editor switches

`visualEditorProperties` is part of the core. It holds three switches and
four view settings.

**ST-12.** A switch is true or false. `"true"` is invalid.

| Switch | When on | Absent means |
| --- | --- | --- |
| `nodeSizeLocked` | A node's width is its height. `NODE_WIDTH` is not drawn. | off |
| `arrowColorMatchesEdge` | Both arrow colours are the edge line colour. `EDGE_SOURCE_ARROW_COLOR` and `EDGE_TARGET_ARROW_COLOR` are not drawn. | off |
| `nodeCustomGraphicsSizeSync` | Each custom graphic takes its node's size. `NODE_CUSTOMGRAPHICS_SIZE_<i>` is not read. | on |

- With a switch on, the overridden property's default, mapping and bypasses are not drawn. They stay in the document and survive export.
- A document that gives both the switch and the overridden property is valid.
- An exporter SHOULD write all three switches.

| View setting | Value |
| --- | --- |
| `NETWORK_CENTER_X_LOCATION`, `NETWORK_CENTER_Y_LOCATION`, `NETWORK_SCALE_FACTOR` | A number |
| `tableDisplayConfiguration` | A table display object |

An importer may ignore the view settings.

A table display object records how an editor shows the node and edge tables.
It is closed at every level.

| Object | Key | Required | Value |
| --- | --- | --- | --- |
| Table display | `nodeTable` | yes | Table |
| Table display | `edgeTable` | yes | Table |
| Table | `columnConfiguration` | yes | Array of column entries. Array order is display order. |
| Table | `sortColumn` | no | string |
| Table | `sortDirection` | no | `ascending` or `descending` |
| Column entry | `attributeName` | yes | string |
| Column entry | `visible` | yes | boolean |
| Column entry | `columnWidth` | no | number |

- An entry whose `attributeName` names no declared column is valid. An importer ignores it.
- A declared column with no entry is shown.
- There is no network table.

Source: Cytoscape Web at commit `3560223b`,
`src/models/VisualStyleModel/VisualStyleOptions.ts:4-17`. Desktop does not
read the object and drops it on export.

## 4. The file

Sections 2 and 3 describe a network and a style. This section states how a
file writes them as JSON. The schema states each object's keys and JSON
types; this section adds what the schema cannot.

**FL-1.** A document is JSON text: a non-empty array. Its first element is
the descriptor, an object with `CXVersion`.

**FL-2.** Every later element is an object with exactly one key. The key is
an aspect name. Its value is an array.

**FL-3.** Each aspect name appears at most once. Aspects appear in any order.

**FL-4.** These aspects hold a fixed number of elements.

| Aspect | Elements |
| --- | --- |
| `attributeDeclarations` | At most one |
| `networkAttributes` | At most one |
| `visualProperties` | Exactly one |
| `visualEditorProperties` | Exactly one |

**FL-5.** Core objects are closed, except the `attributeDeclarations`
element. An unknown key on a node, an edge, a
declaration, the `visualProperties` element or a bypass is invalid.

**FL-6.** Each object matches its table below and the schema. No JSON object
repeats a key.

Every object this document defines is closed: a key it does not list is
invalid. That covers each element of the aspects this document defines (not
`metaData`, `status` or an unknown aspect), a declaration, a mapping, its
`definition`, a map entry, `visualEditorProperties.properties`, a table
display object, and every object-valued visual property value. These places are open, each for the
reason given:

| Place | Why it is open |
| --- | --- |
| A document entry (`{ "<aspect>": [...] }`) | An unknown aspect name is valid (UA-1). |
| A `v` object, a `networkAttributes` element, a declaration section | Its keys are column names. |
| `properties` inside a custom graphics value | [`extensions/custom-graphics.md`](extensions/custom-graphics.md) defines it. |
| A `metaData` or `status` element | Section 7 defines it. FL-7 reads `success` only. |
| The value of an "any (not read)" property | The core does not read it. |

**FL-7.** `status` is optional. Each `status` element has `success: true`. An
element with `success: false`, no `success`, or a `success` that is not a
boolean is invalid: the writer reports that the document is incomplete.

**FL-8.** A document is encoded as UTF-8. It does not start with a byte order
mark.

- JSON exchanged between systems is UTF-8, and a writer adds no byte order mark (RFC 8259, section 8.1).
- A validator reads the file as bytes to check this rule.
- Not run against NDEx, Desktop or Cytoscape Web.

Notes that are not rules:

- A file conventionally has the extension `.cx2`.
- No media type is registered for CX2. Servers send `application/json`.
- Conversion from CX1 is outside this document.

A minimal valid document:

```json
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
| `attributeDeclarations` | The columns of the three tables | 2 |
| `networkAttributes` | The network's values | 2 |
| `nodes` | Nodes, their values and positions | 2 |
| `edges` | Edges and their values | 2 |
| `visualProperties` | Defaults and mappings | 3 |
| `nodeBypasses`, `edgeBypasses` | Bypasses | 3 |
| `visualEditorProperties` | Editor switches and view settings | 3 |
| `metaData`, `status` | Streaming data (section 7). Optional in the core. A `status` that reports failure is invalid (FL-7). |  7 |

### Descriptor

| Key | Required | JSON type | Notes |
| --- | --- | --- | --- |
| `CXVersion` | yes | string | `2.` then one or more digits: `"2.0"`, `"2.1"`. Any other value is invalid. |
| `hasFragments` | no | boolean | Absent or `false`: each aspect appears once (FL-3). `true` is valid in the core and not streamable (section 7). A repeated aspect is invalid whatever this key holds. |

The descriptor is closed. Any other key is invalid.

### `attributeDeclarations` element

| Key | Required | JSON type | Notes |
| --- | --- | --- | --- |
| `nodes`, `edges` | no | object | Column name to declaration |
| `networkAttributes` | no | object | Column name to network declaration |
| Any other key | no | object | Declarations for the aspect of that name. The core does not read inside it. |

The element is open, unlike the other core objects. A declaration section
for an unknown aspect is valid, as the published page states. NDEx stores
it (`CxAttributeDeclaration.java:44-60`). A misspelt section such as `node`
is valid; an element that uses its columns then breaks NW-4.

Declaration:

| Key | Required | JSON type | Notes |
| --- | --- | --- | --- |
| `d` | yes | string | One of the ten type names (NW-5) |
| `a` | no | string, not empty | Alias (NW-9). Not valid in a network declaration (NW-12). |
| `v` | no | per `d` | Default (NW-11). Not valid in a network declaration (NW-12). |

### `networkAttributes` element

An object. Each key is a network column name. Each value matches the
column's type.

### Node and edge

| Key | Node | Edge | JSON type | Notes |
| --- | --- | --- | --- | --- |
| `id` | required | required | integer | NW-1, NW-2 |
| `s`, `t` | invalid | required | integer | Source and target node ids (NW-3) |
| `v` | optional | optional | object | Column key to value: the alias when the column has one, else the name (NW-10) |
| `x`, `y`, `z` | optional | invalid | number | NW-13 |

### `visualProperties` element

| Key | Required | JSON type | Notes |
| --- | --- | --- | --- |
| `default` | no | object | Keys `network`, `node`, `edge`; each maps property name to value |
| `nodeMapping`, `edgeMapping` | no | object | Property name to mapping |

Mapping:

| Key | Required | JSON type | Notes |
| --- | --- | --- | --- |
| `type` | yes | string | `PASSTHROUGH`, `DISCRETE`, `CONTINUOUS` |
| `definition.attribute` | yes | string, not empty | The column name |
| `definition.type` | no | string | A type name. See ST-9. |
| `definition.map` | discrete, continuous | array | Invalid on a passthrough |

Discrete map entry: `v` (the column value, a scalar) and `vp` (the property
value). Both are required.

Continuous map entry:

| Key | First range | Middle range | Last range | JSON type |
| --- | --- | --- | --- | --- |
| `min`, `minVPValue`, `includeMin` | `min` and `minVPValue` invalid | required | required | number, value, boolean |
| `max`, `maxVPValue`, `includeMax` | required | required | `max` and `maxVPValue` invalid | number, value, boolean |

### Bypass

| Key | Required | JSON type | Notes |
| --- | --- | --- | --- |
| `id` | yes | integer | The node or edge id (ST-10) |
| `v` | yes | object | Property name to value |

### `visualEditorProperties` element

One required key, `properties`: an object holding the switches and view
settings of ST-12. `properties` may be empty.

The aspect is optional. When present it holds exactly one element: an empty
array is invalid. Cytoscape Web throws a TypeError on an empty array
(`extractor.ts:210-211`) and on an element without `properties` (`:257`).

### What the schema does not check

The schema checks shape, closed names, value types of defaults and bypasses,
mapping value types and declared defaults. These rules need a program:
NW-1 to NW-4, NW-6 for element values, NW-9, NW-10, ST-7, ST-8, ST-10, FL-3,
FL-8 and the repeated-key part of FL-6.

## 5. Unknown aspects

**UA-1.** An aspect this document does not name is valid when each element of
its array is an object. The object holds any keys and values. An importer keeps
the aspect and an exporter writes it back unchanged.

| Element | Result | NDEx and Desktop reader (`CXReader.java`, from source) |
| --- | --- | --- |
| An object, any structure | valid | Reads it. |
| A string, number, boolean or null | invalid | Skips it without a report. The element is lost. |
| An array | invalid | Ends the aspect early. The read then fails. |

An empty array is valid. The schema enforces this rule.

An exporter SHOULD give every element of one aspect the same keys, as the
published page advises. Elements with different keys are valid.

- This is the only extension mechanism. A core object takes no extra key (FL-5).
- A third party SHOULD choose a prefix for its aspect and column names. Existing prefixes: `cy`, `cyWeb`, `HCX::`.

## 6. Exporters and importers

**EX-1.** An exporter MUST write a valid document.

**EX-2.** An importer MUST accept every valid document. It MUST NOT report a
valid document as invalid.

An exporter SHOULD also write `metaData` and `status` and use the streamable
order (section 7). NDEx and Desktop reject a document without them.

What an importer does with an invalid document is its own policy. Advice:

| Case | Advice |
| --- | --- |
| A null cell | Read it as an absent key (NW-7). Never substitute `0`, `false` or `""`. |
| An unknown visual property | Keep it and report it. Never drop it without a report. |
| `x` without `y`, `y` without `x`, or `z` without both | Read the missing coordinate as 0 and report it. |
| A column named `id`, converted to a flat record (cytoscape.js `data`) | Keep the element id as the record's `id`. Write the column under another key and state which. Never drop the column. |

## 7. Streamable documents

A streamable document is a valid document that a reader can process in one
pass without holding the whole file. Streamable is a separate property: a
document is valid or not, and separately streamable or not.

[`streamable.md`](streamable.md) holds the rules (`SD-1` to `SD-7`):

- `status`: one element, last in the document.
- `metaData`: where it appears, what an element holds, and that its counts match.
- Declarations before use.
- No fragments: no aspect is split across several entries.
- Positions: every node has `x` and `y`, or none has.

In the core, `metaData` and `status` are optional. One core rule reads their
content: a `status` that reports failure is invalid (FL-7).

That page allows one thing FL-3 forbids: a second `metaData` entry. A
validator that knows the core alone reports it as invalid.

## 8. Extensions

An extension adds rules for content the core does not read. A broken
extension does not make the document invalid CX2.

Each extension page has four parts:

1. Purpose.
2. How a file declares that it uses the extension.
3. Its rules.
4. What a tool that does not know the extension sees.

Pages to come:

| Page | Covers |
| --- | --- |
| [HCX](extensions/hcx.md) | `ndexSchema`, the `HCX::` columns, one root node. Written. |
| `cyWebVisualStyles` | Several named styles and the active one |
| `tableVisualProperties` | Column styles |
| `cySubNetworks` | Subnetwork ids |
| [Custom graphics](extensions/custom-graphics.md) | The `properties` of each chart and image kind, and passthrough strings. Draft. |

Seen in the fixtures with no page planned: `cyTableColumn`,
`cyHiddenAttributes`, `filterWidgets`, `cyGroups`.

## 9. Appendix A: reader limits

Valid documents that a named tool rejects or alters. Each row was probed with the case named in the last column, or read
from the tool's source.

| Valid document | Tool | What the tool does | Case |
| --- | --- | --- | --- |
| No `status` aspect | NDEx, Desktop, Cytoscape Web | Reject | S5 |
| No `metaData` aspect | Cytoscape Web | Rejects. NDEx writes its own. | M1 |
| `attributeDeclarations` after an aspect that uses it | NDEx; Desktop | NDEx rejects. Desktop crashes. | O1 |
| Nodes and no `attributeDeclarations` | Desktop | NullPointerException | X-DECL-ABSENT |
| `CXVersion` `"2.1"` or another `2.x` that is not `"2.0"` | Desktop; Cytoscape Web | Desktop's file filter does not take the file. Web rejects. | S3-VERSION |
| A node or edge column named `id` | the `cx2` TypeScript package (2026-12-03) | Rejects. To change. | N3, E6 |
| `EDGE_STACKING`, `COMPOUND_NODE_SHAPE`, `EDGE_CONTROL_POINTS` or `EDGE_LABEL_POSITION` | Cytoscape Web | Drops the property without a message | — |
| A descriptor key before `CXVersion` | Desktop | The file filter does not take the file | X-DESCRIPTOR-ORDER |
| More than 400 characters before the opening `[` | Desktop | Rejects | X-LEADING-TEXT |
| Two column names that differ only by case | Desktop, Cytoscape Web, ndex2 | Merge them into the first; one value is lost with no message. With two types, Desktop rejects. | CW4, CW4-TYPE |
| A default of `0`, `false` or `""` | Desktop, ndex2 | Drop the default | X-DEFAULT-FALSY |
| Some nodes without a position | NDEx; Desktop | NDEx rejects. Desktop loads the node at 0,0 and exports `x` 0 and `y` 0. | N4 |
| A `SUID` column | Desktop | Replaces the values with its own; exports none | — |
| Network `selected` | Desktop | Drops the value | — |
| Node `represents`; edge `name`; any `shared name`; `shared interaction` | Desktop | Imports the values and drops them on export | — |
| Network `name`, `description` or `version` not `string` | NDEx | ClassCastException on upload (not run against a server) | X-NAME-NOT-STRING |
| Node `name` not `string`; `represents` or `alias` not `string` or `list_of_string` | NDEx | Not indexed; node search misses the node | — |
| `nodeSizeLocked` on, with width and height mappings | Desktop | Exports both mappings | EX6 |

Two notes on invalid documents that tools write or accept:

- NDEx converts NaN and Infinity to null (`AttributeDeclaredAspect.java`, `convertSingleAttributeValue`). A null cell is valid and states no value (NW-7).
- Desktop imports `integer` 3000000000 and exports −1294967296 (row A1-RANGE). The value is invalid (NW-6).

## Appendix B: Desktop's fallback values

For reference only (ST-11). Not filled: the values come from Desktop's
lexicon (`BasicVisualLexicon.java` in cytoscape-api, `DVisualLexicon.java`
in cytoscape-impl), converted to their CX2 spelling.

Known so far: `EDGE_STACKING` `AUTO_BEND`, `COMPOUND_NODE_SHAPE`
`ROUND_RECTANGLE`.
