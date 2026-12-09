# CX2 core format: decisions and checks

Record for the 2026-12-03 draft of [`core.md`](core.md). Not part of the
format. `core.md` and `core.schema.json` state the rules; this file states
who ruled what, which files the rules affect and what is not verified.

## Decided

| # | Question | Ruling (Dylan, 2026-12-03) |
| --- | --- | --- |
| Q28 | Which of the nine open "CX2 Visual Styles" rows (T234, cw/cx2 D-277) change the spec? (Dylan, 2026-12-09) | Items 1-8 as T234 proposed: no bezier or segment arrays, arrow shapes without `vee`, `COMPOUND_NODE_SHAPE` uppercase, label rotation and stacking density stay number, label background shape stays any (not read), custom graphics margins required, `NODE_BORDER_WIDTH` 0 or more. Item 9: Desktop's line styles, border styles and arrow shapes are valid, lowercased as ndex-object-model writes them (13, 12 and 9 values). Fallback to `solid` and `triangle` is agent advice, not ruled. |
| Q27 | Do `COMPOUND_NODE_PADDING` and `EDGE_SELECTED` keep the Q25 types? (Dylan, 2026-12-08) | No. Both are any (not read) again. ndex-object-model lists them in `cx1CarryOverVPNames` and copies Desktop's string through: every Desktop 3.10.5 export in `evidence/desktop-custom-graphics-names/` writes `"10.0"` and `"false"`. `NODE_X/Y/Z_LOCATION` stay number: ndex-object-model 2.5.7 converts them; 2.5.2 copied them as strings. |
| Q26 | Is a CSS named colour a valid colour? (Dylan, 2026-12-08) | Yes. Any of the 148 CSS Color 4 names. Lowercase only, `transparent` excluded, and custom graphics colours stay `#RRGGBB` (agent choices, not ruled). Cytoscape Web writes `"red"`; cytoscape.js reads names in any case. Desktop not run. |
| Q25 | Which value types do the six "any (not read)" rows take that the "CX2 Visual Styles" page types? (Dylan, 2026-12-08) | `COMPOUND_NODE_PADDING` number, 0 or more. `NODE_X_LOCATION`, `NODE_Y_LOCATION`, `NODE_Z_LOCATION` number. `EDGE_SELECTED` boolean. `EDGE_SELECTED_PAINT` colour. `EDGE_STACKING` and `NODE_BORDER_WIDTH` keep the spec's types. `EDGE_SELECTED` takes P and D mappings, as `NODE_SELECTED` and every other boolean (agent choice, not ruled). |
| Q24 | Is a numeric string a valid default for a number column? | No. The published example `"v": "0.0"` on a `double` is invalid (NW-11). NDEx fails to cast it when an element uses the default (`AttributeDeclaredAspect.java:142-164`, from source, not run). |
| Q23 | Is `EDGE_BEND` a visual property name? | No. The published bypass example is invalid (ST-1). `EDGE_CONTROL_POINTS` carries bends. Not loaded in Desktop or Cytoscape Web. |
| Q22 | What may an unknown aspect hold? | An array of objects. Each object has any structure. A scalar, null or array element is invalid (UA-1). An exporter SHOULD give the elements the same keys. NDEx and Desktop were read from source, not run. |
| Q21 | Is a null attribute value valid? | Yes, as a table cell or network attribute. It states no value, as an absent key does. Null stays invalid in a list, a declared default and a visual property value. Desktop and Cytoscape Web were not probed. |
| Q20 | Does the core require UTF-8? | Yes, with no byte order mark (FL-8), from RFC 8259. Not run against any tool. The file extension, the media type and CX1 conversion are notes, not rules. |
| Q19 | Does the core state its scope? | Yes. A document holds one network. A collection is outside the core. `cySubNetworks` and `cartesianLayout` are unknown aspects (UA-1). No name is reserved. |
| Q18 | Does the core state the axis directions? | Yes: `x` grows right, `y` grows down, in the unit of the size properties. `z` is not defined. Text under NW-13, no rule. Desktop and Cytoscape Web were not run for it. |
| Q17 | May `attributeDeclarations` declare columns for another aspect? | Yes. The element takes any other key, with an object as its value. The core does not read inside it. This follows the published page. |
| Q16 | Must an element use the alias when its column has one? | Yes. The column name is then invalid as a key in `v` (NW-10). This follows the published page. No tool read rejects the name. |
| Q1 | Which `CXVersion` values are valid? | Any `2.x`. The schema pattern is `^2\.[0-9]+$`. |
| Q8 | The value type of the properties with none. | 20 rows take the type every fixture value has. 8 rows were "any (not read)": real NDEx files hold off-type values there. Q25 typed 6 of them; Q27 returned 2; 4 remain (`NODE_LABEL_BACKGROUND_SHAPE`, `EDGE_LABEL_BACKGROUND_SHAPE`). `EDGE_STACKING`, `COMPOUND_NODE_SHAPE`, `EDGE_CONTROL_POINTS` and the edge label anchors come from Desktop's source (cytoscape-api and cytoscape-impl 3.10.4, ndex-object-model 2.5.7), read 2026-12-03. |
| Q13 | Is there a range for node and edge ids? | -(2^53 - 1) to 2^53 - 1, as for `long` (NW-1). The schema enforces it. |
| Q12 | Which column types does a passthrough mapping read? | The table under ST-9, by value type. Two entries differ from `checkMappingRules.ts:36-98` and need a Desktop check (Not verified). |
| Q11 | Which other objects are closed? | Every object the document defines, including each nested visual property value. FL-6 lists the places left open and why. |
| Q10 | Is a document whose `status` reports failure valid? | No (FL-7). A missing `status` stays valid in the core, as ruled. |
| Q9 | Is a bound included by both neighbours invalid? | Only when the two give it different values. Included by neither is invalid (ST-8). The MN4 probe has the same value on both sides and is now valid; case `MN4-DIFFERENT` gives the bound two values and is invalid. |
| Q8b | Does the spec state a fallback value for a property the `default` block omits? | No. The renderer chooses (ST-11). Appendix B lists Desktop's values for reference; it is not filled yet. |
| Q7 | Which descriptor keys are core? | `CXVersion` and `hasFragments`. The descriptor is closed. `streamable.md` makes `hasFragments: true` not streamable (S-Q1). |
| Q15 | Is `visualEditorProperties` with no element, or an element without `properties`, invalid? | Yes. The aspect may be absent. When present it holds exactly one element, and `properties` is required. |
| Q14 | What does `tableDisplayConfiguration` hold? | A closed object: `nodeTable` and `edgeTable`, both required, each with `columnConfiguration` and optional `sortColumn` and `sortDirection` (ST-12). Read from Cytoscape Web source. |
| Q6 | Is `NODE_IMAGE_<i>_SIZE` without a numeric `HEIGHT` and `WIDTH` invalid? | Yes. The value type is image size: a closed object, both keys required, each 0 or more. No continuous mapping. In the `cx2` TypeScript package, row X-IMAGE-SIZE changes from none to reject. |
| Q5 | What does a continuous mapping with one range mean? | It is invalid. A continuous mapping has at least two ranges (ST-8). In the `cx2` TypeScript package, row CW5 changes from warn to reject. |
| Q4 | May `attributeDeclarations` hold several elements? | No (FL-4). No page defines fragments (S-Q1). In the `cx2` TypeScript package, rows X-DECL-COUNT and X-DECL-COUNT-UNUSED change from warn to reject. |
| Q3 | May a node have `x` without `y`, or `z` without both? | No. `x` and `y` come together; `z` needs both (NW-13). The schema enforces it. |
| Q2c | Is a Desktop built-in column with another type valid? | No. A name is reserved when another type stops NDEx or Desktop loading the document (NW-14). `SUID`, `represents` and `alias` stay ordinary. In the `cx2` TypeScript package, row CD1 changes from warn to reject. |
| Q2b | May a node or edge column be named `id`? | Yes. It is an ordinary column. In the `cx2` TypeScript package, rows N3 and E6 change to no requirement. |
| Q2a | Must network `name`, `description` and `version` be `string`? | Yes. A declaration of one with another type is invalid (NW-14). The schema enforces it. |

## Differences from the published page

Compared on 2026-12-03 with "Cytoscape Exchange Format Specification (Version
2)", 2025-07-22,
<https://cytoscape.org/cx/cx2/specification/cytoscape-exchange-format-specification-(version-2)/>.
[`streamable.md`](streamable.md) lists the differences on `metaData`,
`status`, order and fragments.

### The core and the published page disagree

| # | Published page | Core | Basis |
| --- | --- | --- | --- |
| 1 | The `visualEditorProperties` element holds `nodeSizeLocked` and the other settings directly. Its example has no `properties` key. | The element has one key, `properties`, which holds them. The published example is invalid. | Q15. All 22 elements in the files scanned have `properties` alone. |
| 2 | `tableDisplayConfiguration`: either table may be omitted; `sortColumn` may be null; the text names a network table. | `nodeTable` and `edgeTable` are required. Null is invalid. No other key. | Q14, from Cytoscape Web source. |
| 3 | The bypass example sets `EDGE_BEND` to a list of three numbers. | `EDGE_BEND` is not a visual property name (ST-1). The example is invalid (Q23). | The property table. No file scanned has it. |
| 4 | The declaration example gives a `double` column the default `"0.0"`. | A default matches its column's type (NW-11). The example is invalid (Q24). | — |
| 5 | `id` is not allowed as an attribute name. | `id` is an ordinary column. | Q2b. |
| 6 | When one node has `x` and `y`, every node has them. The same for `z`. | Per node (NW-13). All or none for `x` and `y` is a streamable rule (SD-7). | Q3 covers `x` with `y`. Ruling S-Q6 in `streamable.md`. |
| 7 | When a column has an alias, an element must use the alias. | The same: the alias (NW-10). | Ruling Q16. |
| 8 | Node `represents` is `string` and `alias` is list of string, both reserved. | Ordinary columns, with advice. | Q2c. |
| 9 | Attributes of an opaque aspect "can also be declared in the attributeDeclarations aspect". | The same. Any other key is valid and holds an object. | Ruling Q17. All 45 elements scanned hold the three keys only. |
| 10 | `status` is required. Aspects follow `attributeDeclarations`. | Neither, in the core. | Q10, FL-3. `streamable.md` SD-1, SD-5. |
| 11 | NDEx writes null where a CX1 value was NaN or Infinity. | A null cell or network attribute is valid and states no value (NW-7). | Ruling Q21. No file scanned has one. |
| 12 | Each element of an opaque aspect is an object, all of one structure. | Each element is an object (UA-1, Q22). One structure is exporter advice, not a rule. | — |

### The published page states it and the core does not

| # | Published page | Core today |
| --- | --- | --- |
| 13 | `x` grows to the right and `y` grows downward. Units are pixels. | Stated under NW-13 (Q18). The unit is the unit of the size properties, not "pixels". |
| 14 | Its rules are for a single network. A collection keeps `cartesianLayout`. | Stated in section 1 (Q19): one network per document; a collection is outside the core; the two aspects are unknown aspects. |
| 15 | A file has the extension `.cx2`. | A note in section 4. No rule. |
| 16 | A converter from CX1 copies `cartesianLayout` onto the nodes and drops the aspect. | A note in section 4: conversion from CX1 is outside the core. |

### Neither states it

| # | Gap |
| --- | --- |
| 17 | The text encoding. Now FL-8: UTF-8, no byte order mark (Q20). |
| 18 | A media type. None is registered. A note in section 4 says so. |

## Differences from the CX2 Visual Styles page

Compared on 2026-12-08 with "CX2 Visual Styles", 2025-02-10,
<https://cytoscape.org/cx/cx2/cx2-visual-styles/>. Section 3 of `core.md`
takes the page's Desktop names, Desktop value conversions and `nodeImageFit`.

| Property | Page | Spec | Ruling |
| --- | --- | --- | --- |
| `EDGE_STACKING` | `none`, `AUTO_BEND` | `AUTO_BEND`, `HAYSTACK` | Keep the spec (Q25). |
| `NODE_BORDER_WIDTH` | number above 0 | number, 0 or more | Keep the spec (Q25). |
| `COMPOUND_NODE_PADDING` | number, 0 or more | any (not read) | Number, 0 or more (Q25); any (not read) again (Q27). |
| `NODE_X_LOCATION`, `NODE_Y_LOCATION`, `NODE_Z_LOCATION` | number | was any (not read) | Number (Q25). |
| `EDGE_SELECTED` | boolean | any (not read) | Boolean (Q25); any (not read) again (Q27). |
| `EDGE_SELECTED_PAINT` | colour | was any (not read) | Colour (Q25). |
| `EDGE_BEZIER_POINT_DISTANCES`, `EDGE_BEZIER_POINT_WEIGHTS`, `EDGE_SEGMENT_DISTANCES`, `EDGE_SEGMENT_WEIGHTS` | properties, arrays of numbers, Desktop name `EDGE_BEND` | not in the table (ST-1) | Do not add (Q28). |
| `EDGE_SOURCE_ARROW_SHAPE`, `EDGE_TARGET_ARROW_SHAPE` | text lists 13 values; schema lists 8, with `vee` | 13 values, no `vee` | Keep the 13 and add Desktop's 9 lowercased shapes; no `vee` (Q28). |
| `COMPOUND_NODE_SHAPE` | text lists 9 lower-case shapes; schema lists `rectangle`, `round-rectangle` | 9 upper-case names | Keep (Q28). Desktop's full list not read. |
| `NODE_LABEL_ROTATION`, `EDGE_LABEL_ROTATION` | -360 to 360 | number | Keep number (Q28). |
| `EDGE_STACKING_DENSITY` | 0 to 1 | number | Keep number (Q28). |
| `NODE_LABEL_BACKGROUND_SHAPE`, `EDGE_LABEL_BACKGROUND_SHAPE` | `none`, `rectangle`, `round-rectangle` | any (not read) | Keep any (not read) (Q28). |
| `NODE_CUSTOMGRAPHICS_POSITION_<i>` | `MARGIN_X`, `MARGIN_Y` optional | all 5 keys required | Keep (Q28). |
| `NODE_BORDER_STYLE`, `EDGE_LINE_STYLE` | Desktop-only values (`marquee_dash`, `zigzag` and others) | added | Desktop writes each name lowercased; added to the enums (Q28). |
| `EDGE_CURVE_STYLE` | Desktop name `EDGE_BEND` | Desktop name column copies the page | Under verification. |
| `NODE_LABEL_FONT_FACE` | `FONT_NAME` not listed | `FONT_NAME` optional | Keep the spec; the page lists it for `EDGE_LABEL_FONT_FACE`. |
| `nodeImageFit` | an editor property | was not listed; the element was closed | Added as a switch (ST-12). Its default and Desktop's handling are not verified. |

## Real files this draft makes invalid

Checked 2026-12-03 with a scratch script that applies the schema (ajv 8,
2020-12) and the rules the schema cannot state. The script is not in the
repo.

- 8 NDEx networks were checked. Two are in `conformance/real`: `2496d8c5-5c74-11ec-b3be-0ac135e8bacf` and `cfb7d52e-a2f2-11ed-9a1f-005056ae23aa`, both public on www.ndexbio.org.
- Six are not redistributed here. Four are public on dev1.ndexbio.org: `06f859c1-8051-11ef-b4e1-005056ae6f73`, `88521140-6a12-11ef-b816-005056ae6f73`, `a9763574-c72f-11ed-a79c-005056ae23aa`, `a5bf5dc8-8ffb-11ef-b136-005056ae6f73`. Two are unlisted and not named.
- All 8 pass the schema.
- All 8 meet every rule.
- 3 hold a bound that both neighbours include: 21 bounds, each with the same value on both sides. ST-8 allows it (Q9).
- 13 files in `evidence/fixtures/cx2` and `evidence/fixtures/hcx` break NW-10: they declare an alias and give the column by name. `small-network.valid.cx2` declares `interaction` with alias `i` and writes `interaction`. The NDEx downloads use the alias throughout.
- `evidence/fixtures/cx2/with-groups.valid.cx2` breaks NW-14: it declares network `version` as `integer`.
- `large-network.valid.cx2`, `medium-network.valid.cx2` and `with-visual-style.valid.cx2` in `evidence/fixtures/cx2` break the closed `visualProperties` element: it holds `properties`, `mappings` and `dependencies`.

The Q25 types (2026-12-08) make these files invalid (ST-3), after Q26 and Q27. Searched: every file under `conformance/`, and `test/fixtures` of the `cx2` TypeScript package. The git-ignored large fixtures there were not searched.

| File | Values |
| --- | --- |
| `conformance/real/2496d8c5-5c74-11ec-b3be-0ac135e8bacf.cx2` | `NODE_X_LOCATION`, `NODE_Y_LOCATION`, `NODE_Z_LOCATION` `"0.0"` in the default, and 41 more `NODE_Z_LOCATION` strings (`"28672.0"`, `"32768.0"`) |
| `conformance/real/cfb7d52e-a2f2-11ed-9a1f-005056ae23aa.cx2` | `NODE_X_LOCATION`, `NODE_Y_LOCATION`, `NODE_Z_LOCATION` `"0.0"` |
| `cx2` package `test/fixtures/ndex`: `a9763574-….valid.cx2`, `cfb7d52e-…hcx.valid.cx2`, `2496d8c5-….valid.cx2` | As the two NDEx files above (not re-checked after Q27) |

The two NDEx files in `conformance/real` expect core `invalid`, and so not streamable. `multi-style.cx2` (Q26) and `Small_HCX_Example.cx2` (Q27) are valid. `conformance/core/cases/ST-3-*` hold one invalid and one boundary-valid case per typed property; the `COMPOUND_NODE_PADDING` and `EDGE_SELECTED` cases are valid since Q27.

## Not verified

- Whether Cytoscape Web's TypeError on a missing `nodeTable` or `edgeTable` fails the whole load. `converter.ts:88` has no try; the callers were not traced.
- A `visualEditorProperties` element with its fields at the top level and no `properties`. A note in the `cx2` TypeScript package says real exports do this. No writer read (Web, Desktop 2.8.4 CX app, ndex-object-model, ndex-rest) produces it and no file scanned has it. This draft makes it invalid. The ndex2 Python client and py4cytoscape were not read.
- `sortColumn` without `sortDirection`. Cytoscape Web sets and clears them together. This draft allows either alone.
- `columnWidth` of zero or below. Cytoscape Web's grid enforces 80 on resize and does not check an imported value. This draft allows any number.
- Passthrough from a numeric column to a string property (`NODE_LABEL` from a `double`). This draft says it applies; the `cx2` TypeScript package says `string` only. Not run in Desktop.
- Passthrough from a `string` column to a number property. This draft says it does not apply; the `cx2` TypeScript package says it does. Not run in Desktop.
- What "names an image" means for a custom graphics passthrough. `extensions/custom-graphics.md`, "Passthrough columns", lists what Desktop and Cytoscape Web read, from source. Not run.
- The Desktop lexicon was read at tag 3.10.4. Whether the cited files match 3.10.3 is not confirmed.
- Anchor `NONE`. Desktop's `Position` enum has it (`Position.java:40-49`), and Desktop's own reader fails on it and resets the whole position. This draft leaves it out of the anchor list.
- A control point or edge label position with an extra key. NDEx and Desktop ignore it. This draft makes it invalid, as for the other value objects.
- The property table against Desktop's full property list. The registry of the `cx2` TypeScript package knows 66 of the 118 names; it has a value rule for 62.
- The enum lists against Desktop's. They are the lists of the `cx2` TypeScript package.
- Desktop's `nodeSizeLocked` state when `visualEditorProperties` is absent. Needs a Desktop probe: no aspect, unequal `NODE_WIDTH` and `NODE_HEIGHT`.
- Which of width and height Desktop treats as the source under `nodeSizeLocked`. This draft says height, from a note in the `cx2` TypeScript package; its Desktop finding was not read in full.
- What Desktop and Cytoscape Web do with a column given under its name when it has an alias, or under both. NDEx reads either and keeps the alias value (`AttributeDeclaredAspect.java`, from source).
- What NDEx and Desktop do with a null list element. Not probed.
- What NDEx, Desktop and Cytoscape Web do with a byte order mark or a UTF-16 file (FL-8). Not probed.
- Whether real NDEx files contain null where a NaN was. No fixture has one.
- What Desktop and Cytoscape Web do with a null cell (NW-7, Q21). Not probed.
- What NDEx, Desktop and Cytoscape Web do with a scalar or array element in an unknown aspect (UA-1, Q22). NDEx and Desktop were read from `CXReader.java`; Cytoscape Web was not read.
- NDEx's behaviour for reserved names was read from source and not run against a server.
- The schema was run with ajv only. The schema evaluator of the `cx2` TypeScript package does not support `oneOf`, `anyOf`, `allOf` or `dependentRequired`, which the schema uses.

## Case to rule

One line per row of the validator matrix of the `cx2` TypeScript package (139 rows). Each row
has a case of the same name under `conformance/`, except the six `H` rows, which the
HCX cases replace. "Probe under this draft" is what a scratch script reported for the probe of that name: `schema` when the schema rejects it,
`rule check` when a rule the schema cannot state rejects it, `passes` when
neither does.

| Case | Rule or section | Core status | Probe under this draft |
| --- | --- | --- | --- |
| S1 | FL-1 | invalid | schema |
| S2 | FL-1 | invalid | schema |
| S3 | FL-1 | invalid | schema |
| S3-VERSION | FL-1 | invalid | fails |
| X-DESCRIPTOR-ORDER | §9 | valid | passes |
| X-LEADING-TEXT | §9 | valid | passes |
| S4 | FL-2 | invalid | schema |
| ER6 | FL-2 | invalid | schema |
| OA1 | FL-2 | invalid | schema |
| ER7 | FL-1 | invalid | schema |
| S5 | §7 | valid in core | passes |
| X-STATUS-SIZE | §7 | not core | passes |
| ER8 | FL-7 | invalid | fails |
| X-STATUS-ERROR | §7 | not core | passes |
| S6 | §7 | valid in core | passes |
| O2 | §7 | valid in core | passes |
| S7 | FL-3 | invalid | rule check |
| X-METADATA-COUNT | §7 | not core | rule check |
| X-METADATA-POST | §7 | not core | rule check |
| O1 | §7 | valid in core | passes |
| OA2 | UA-1 | valid | passes |
| M1 | §7 | valid in core | passes |
| M2 | §7 | valid in core | passes |
| M2-ZERO | §7 | valid in core | passes |
| M3 | §7 | not core | passes |
| X-ELEMENT-COUNT | §7 | valid in core | passes |
| IM1 | FL-6 | invalid | schema |
| IM1-NULL | NW-7 | invalid | schema |
| A2 | NW-5 | invalid | schema |
| A2-FLOAT | NW-5 | invalid | schema |
| CW1 | FL-6 | invalid (was warn) | schema |
| X-DECL-UNKNOWN-KEY | FL-5 | invalid | schema |
| X-DECL-COUNT | FL-4 | invalid in core (was warn) | schema, rule check |
| X-DECL-COUNT-TWICE | FL-4 | invalid | schema |
| X-DECL-COUNT-UNUSED | FL-4 | invalid in core (was warn) | schema, rule check |
| X-DECL-ABSENT | NW-4 | valid (was warn) | passes |
| X-DECL-EMPTY | NW-4 | valid (was warn) | passes |
| CW2 | NW-12 | invalid | schema |
| CW3 | NW-12 | invalid | schema |
| CW4 | NW-8 | valid (was warn) | passes |
| CW4-TYPE | NW-8 | valid (was warn) | passes |
| IM2 | FL-6 | invalid | schema |
| IM3 | NW-9 | invalid | rule check |
| A1 | NW-6 | invalid | rule check |
| A1-STRING | NW-6 | invalid | rule check |
| A1-DEFAULT | NW-11 | invalid | schema |
| A1-RANGE | NW-6 | invalid (was warn) | rule check |
| A6 | NW-7 | invalid | schema |
| X-DEFAULT-FALSY | NW-11 | valid | passes |
| AI6 | NW-6 | invalid | schema, rule check |
| A8 | NW-4 | invalid | rule check |
| A9 | NW-4 | invalid | rule check |
| IM4 | NW-7 | valid (Q21; was warn) | passes |
| IM4-NETWORK | NW-7 | valid (Q21) | passes |
| X-NET-ATTR-COUNT | FL-4 | invalid | schema |
| X-NAME-NOT-STRING | NW-14 | invalid | schema |
| X-NAME-NOT-STRING-NAME | NW-14 | invalid | schema |
| IM5 | FL-6 | invalid | schema |
| IM5-NODE | FL-6 | invalid | schema |
| X-ELEMENT-UNKNOWN-KEY | FL-5 | invalid | schema |
| N1 | NW-1 | invalid | schema |
| N2 | NW-1 | invalid | rule check |
| N3 | NW-14 | valid | passes |
| N4 | NW-13 | valid (was reject) | passes |
| N5 | NW-13 | valid (was reject) | passes |
| IM6 | NW-13 | invalid | schema |
| E1 | FL-6 | invalid | schema |
| E2 | NW-2 | invalid | rule check |
| E3 | FL-6 | invalid | schema |
| E4 | NW-3 | invalid | rule check |
| E5 | NW-3 | invalid | rule check |
| E6 | NW-14 | valid | passes |
| B1 | FL-6 | invalid | schema |
| B2 | FL-6 | invalid | schema |
| BV2 | ST-2 | invalid | schema |
| BV5 | ST-2 | invalid | schema |
| B3 | ST-10 | invalid | rule check |
| B4 | ST-10 | invalid | rule check |
| IM7 | FL-6 | invalid | schema |
| IM7-MISSING | FL-6 | invalid | schema |
| B5 | ST-3 | invalid (was warn) | schema |
| IM8 | ST-1 (was FL-6) | invalid | schema |
| V1 | FL-4 | invalid | schema |
| V3 | FL-5 | invalid (was warn) | schema |
| V10 | FL-6 | invalid | schema |
| V4 | ST-1 | invalid (was warn) | schema |
| X-UNKNOWN-VP | ST-1 | invalid (was none) | schema |
| V6 | ST-4 | invalid | schema |
| V7 | FL-6 | invalid | schema |
| V8 | FL-6 | invalid | schema |
| V9 | FL-6 | invalid | schema |
| SR1 | FL-6 | invalid | schema |
| SR2 | FL-6 | invalid | schema |
| SR3 | ST-8 | invalid | schema, rule check |
| SR4 | ST-8 | invalid | rule check |
| SR5 | ST-8 | invalid | rule check |
| SD3 | ST-2 | invalid | schema |
| MC1 | ST-5 | invalid | schema |
| MC3 | ST-2 | invalid | schema |
| MP2 | ST-6 | invalid | schema |
| MD2 | ST-7 | invalid | rule check |
| MN2 | ST-8 | invalid | rule check |
| MN3 | ST-8 | invalid | rule check |
| MN4 | ST-8 | valid when both sides give the same value; else invalid | passes (the probe has the same value; case `MN4-DIFFERENT` has different values and is invalid) |
| MI1 | ST-9 | valid (was warn) | passes |
| MI2 | ST-9 | valid (was warn) | passes |
| MI3 | ST-9 | valid (was warn) | passes |
| MI4 | ST-9 | valid (was warn) | passes |
| VP1 | ST-3 | invalid | schema |
| VP2 | ST-3 | invalid | schema |
| VP3 | ST-3 | invalid | schema |
| VP4 | ST-3 | invalid | schema |
| VP5 | ST-3 | invalid | schema |
| VP6 | ST-3 | invalid | schema |
| VP7 | ST-3 | invalid | schema |
| X-IMAGE-SIZE | ST-3 | invalid (was none) | schema |
| VP9 | ST-3 | invalid outer shape | schema |
| VP9-NAME | ST-3 | invalid outer shape | schema |
| VP10 | ST-3 | invalid | schema |
| VEP1 | ST-12 | invalid | schema |
| X-VEP-COUNT | FL-4 | invalid (was warn) | schema |
| X-TABLE-VP-COUNT | §8 | not core | passes |
| X-SUBNETWORKS-ID | §8 | not core | passes |
| CWS1 | §8 | not core | passes |
| CWS2 | §8 | not core | passes |
| CWS3 | §8 | not core | passes |
| CWS4 | §8 | not core | passes |
| CWS5 | §8 | not core | passes |
| CWS1-VERSION | §8 | not core | passes |
| H1 | §8 | not core | passes |
| H2 | §8 | not core | passes |
| H3 | §8 | not core | passes |
| H4 | §8 | not core | passes |
| H5 | §8 | not core | passes |
| H7 | §8 | not core | passes |
| CW5 | ST-8 | invalid (was warn) | schema |
| CW6 | ST-8 | invalid | schema |
| CW6-MAX | ST-8 | invalid | schema, rule check |
| CD1 | NW-14 | invalid | fails |

- 139 of 139 probes match the core status.
- A row with status "not core" has no expected result.
- `IM4` and `IM4-NETWORK` hold a null cell and a null network attribute. Ruling Q21 made both valid; the rows said invalid until 2026-12-07.
- `N1` (a node with no `id`) and `MP2` (a `map` on a passthrough mapping) were listed under FL-6. The schema rejects both, and each breaks a narrower rule: NW-1 and ST-6. `IM6` (a node whose `x` is a string) moved from FL-6 to NW-13 for the same reason.

### Cases with no matrix row

Added 2026-12-07. None has a row in the validator matrix; the example validator in `packages/validator` gives each the result below.

| Case | Rule | Core status |
| --- | --- | --- |
| NW-13-X-ONLY | NW-13 | invalid: `x` without `y` |
| NW-13-Z-NO-Y | NW-13 | invalid: `x` and `z` without `y` |
| FL-6-REPEATED-KEY | FL-6 | invalid: node declarations repeat `name`. A repeated column name (NW-8) is always a repeated key. |
| FL-6-REPEATED-KEY-ESCAPED | FL-6 | invalid: a node has `id` twice, once escaped |
| MN4-DIFFERENT | ST-8 | invalid: both neighbours include a bound, with different values |
| NW-1-MAX-ID | NW-1 | valid: ids `2^53 - 1` and `-(2^53 - 1)` |
| NW-1-OVER-MAX-ID | NW-1 | invalid: node id `2^53` |
| NW-3-SELF-LOOP | NW-3 | valid |
| NW-3-PARALLEL-EDGES | NW-3 | valid |
| NW-2-SHARED-ID | NW-2 | valid: a node and an edge share ids 7 and 8 |
| `extensions/hcx` valid-dag | HCX-4 | valid HCX: a node with two parents |
