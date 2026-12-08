# Open D-275 rows checked against Web, cx and ndex-object-model

The page "CX2 Visual Styles" (`page.txt` in this folder) differs from
`spec/core.md` section 3 on nine points that D-275 left open. This report
gives what each tool does, with file and line, and a proposed ruling. No rule
in `spec/` changes here.

## Sources

| Source | Version | Where read |
| --- | --- | --- |
| Cytoscape Web | branch `app-api-changes`, `f3644c0` (working tree) | `src/` |
| cytoscape/cx (Desktop's CX2 reader and writer) | 2.8.4, `c6abd54` | `src/main/java/org/cytoscape/io/internal/` |
| ndex-object-model | 2.5.7 (Desktop) and 3.0.6 (NDEx) | Jars only; no source on disk. Excerpts quoted in cw/cx2 `docs/java-validators/raw/audit-ndex.md` (commits in its `README.md`). |
| ndex-object-model runs | 2.5.7 desktop, 3.0.6 ndex, 3.0.6 upload | `probes/*.cx2` through cw/cx2 `pnpm probes:java --json`; output `probes/results.json` |
| Desktop export | Cytoscape 3.10.5, cx 2.8.4 | `../desktop-custom-graphics-names/bar.cx2` line 7 (a Desktop CX2 export) |
| Real files | `conformance/real/` (5 files) and cw/cx2 `test/fixtures/` | Grep of the property names and values |

`page.txt:N` cites the page copy. `web:` paths start at Cytoscape Web `src/`.
`cx:` paths start at cytoscape/cx `src/main/java/org/cytoscape/io/internal/`.

## Summary

| # | Item | Page | Evidence | Proposed ruling |
| --- | --- | --- | --- | --- |
| 1 | `EDGE_BEZIER_POINT_DISTANCES`, `EDGE_BEZIER_POINT_WEIGHTS`, `EDGE_SEGMENT_DISTANCES`, `EDGE_SEGMENT_WEIGHTS` | Arrays of numbers, Desktop name `EDGE_BEND` (`page.txt:1097-1157`) | No tool reads or writes them; no file holds them. Web has none of the four, nor `EDGE_CONTROL_POINTS` (`web:models/VisualStyleModel/impl/cxVisualPropertyConverter.ts:429-527`). ndex-object-model stores them as raw lists (`audit-ndex.md:948-949`). | Do not add. Unknown names stay invalid (ST-1). `EDGE_CONTROL_POINTS` stays the one bend property. |
| 2 | Arrow shape values | Value list has `arrow` and the `open_*` shapes; JSON schema has `vee` and lacks them (`page.txt:1199-1218`, `1289-1308`) | Web's enum is the spec's 13 values, no `vee` (`web:models/VisualStyleModel/VisualPropertyValue/EdgeArrowShapeType.ts:1-15`). One real file uses `arrow`; none uses `vee`. | Keep the spec's 13 values. Do not add `vee`. |
| 3 | `COMPOUND_NODE_SHAPE` | Lowercase; list of 9, schema of 2 (`page.txt:944-965`) | Desktop writes `"ROUND_RECTANGLE"` (`bar.cx2:7`). All 12 occurrences in the files are `ROUND_RECTANGLE`. Web does not read it (`cxVisualPropertyConverter.ts:429-527`). Desktop's full value list: not determined. | Keep uppercase with underscores. Keep the spec's 9 values until Desktop's list is read. |
| 4 | `NODE_LABEL_ROTATION`, `EDGE_LABEL_ROTATION` | -360 to 360 (`page.txt:576-585`, `1634-1643`) | Web's editor caps at 360 (`web:models/VisualStyleModel/impl/defaultVisualStyle.ts:150`, `:578`); the renderer takes any number (`web:features/NetworkPanel/CyjsRenderer/cyjsRenderUtil.ts:77-79`). ndex-object-model accepts 720 and -720 (`probes/scalars.cx2`). Desktop's range: not determined. | Keep "number". |
| 5 | `EDGE_STACKING_DENSITY` | 0 to 1 (`page.txt:1776-1785`) | Web does not read it. ndex-object-model accepts 2.0 (`probes/scalars.cx2`). Every file and the Desktop export hold 0.5. Desktop's range: not determined. | Keep "number" until Desktop's range is read. |
| 6 | `NODE_LABEL_BACKGROUND_SHAPE`, `EDGE_LABEL_BACKGROUND_SHAPE` | `none`, `rectangle`, `round-rectangle` (`page.txt:393-402`) | Web does not read them. Files hold `none`, `round-rectangle` and `NONE` (cw/cx2 `test/fixtures/ndex/1366ba85-9acc-11ef-9702-005056ae6f73.hcx.valid.cx2:5105`, `:5224`). Desktop's value list: not determined. | Keep "any (not read)". The page's enum would make the `NONE` file invalid. |
| 7 | `NODE_CUSTOMGRAPHICS_POSITION_<i>` margins | `MARGIN_X`, `MARGIN_Y` optional (`page.txt:703`) | ndex-object-model 2.5.7 and 3.0.6 reject a position without `MARGIN_X`, or without both (`probes/results.json`). Web's API check requires both (`web:app-api/core/validation.ts:331-336`). All 64 positions in the files carry both. | Keep both required. |
| 8 | `NODE_BORDER_WIDTH` | Above 0 (`page.txt:307-314`) | Web's default is 0 (`defaultVisualStyle.ts:67`) and Web writes 0 (cw/cx2 `test/fixtures/cytoscape-web/multi-style.cx2:118`). NDEx files hold 0 (cw/cx2 `test/fixtures/ndex/2496d8c5-5c74-11ec-b3be-0ac135e8bacf.valid.cx2:2008`). ndex-object-model accepts 0.0. | Keep "0 or more" (confirms D-275). |
| 9 | Desktop-only border and line styles (`marquee_dash` and 11 more; 12 more for edges) | Desktop only (`page.txt:284-296`, `1174-1187`) | What Desktop writes: not determined. cx hands the serialized value to ndex-object-model's `CXToCX2VisualPropertyConverter` (`cx:cx_writer/VisualPropertiesGatherer.java:458`, `cx:cxio/CxExporter.java:1601`, `:1654`); that source is not on disk. No file holds any of them. | Not determined. A Desktop export probe must set each style and read the CX2 value. |

## 1. Bezier and segment arrays

- Web: no match for any of the four names or `EDGE_CONTROL_POINTS` in `src/`.
  The converter table `cxVisualPropertyConverter.ts:429-527` lists every CX2
  name Web reads and writes.
- cx 2.8.4: no match for any of the five names. Desktop's `EDGE_BEND` value
  goes through ndex-object-model's converter (`CxExporter.java:1601`, `:1654`).
- ndex-object-model: `VisualPropertyTable.castVPValue` turns
  `EDGE_CONTROL_POINTS` into `EdgeControlPoint` objects and returns any other
  list unchanged (`audit-ndex.md:943-949`). `probes/scalars.cx2` carries
  `EDGE_BEZIER_POINT_DISTANCES` and `EDGE_BEZIER_POINT_WEIGHTS`; all three runs
  accept it.
- Files: the four names occur in no file. `EDGE_CONTROL_POINTS` occurs once, an
  edge bypass with one `{sin, cos, ratio}` point (cw/cx2
  `test/fixtures/ndex/1366ba85-9acc-11ef-9702-005056ae6f73.hcx.valid.cx2:5581`).
- Relation to `EDGE_CONTROL_POINTS`: not determined. The page gives both
  forms the Desktop name `EDGE_BEND`. No source on disk converts one form into
  the other.

## 2. Arrow shape

- The page contradicts itself. Its value list (`page.txt:1199-1212`) is the
  spec's 13 values. Its JSON schema (`page.txt:1217`) is 8 values with `vee`.
- Web: `EdgeArrowShapeType.ts:1-15` is the spec's 13 values. Import maps
  `arrow` to `triangle` (`cxVisualPropertyConverter.ts:352-361`). The renderer
  maps `open_*` to the filled shape with a hollow fill
  (`web:models/VisualStyleModel/impl/edgeArrowShapeImpl.ts:15-29`).
- ndex-object-model: accepts `vee` and `open_delta` (`probes/scalars.cx2`). It
  stores any scalar (cw/cx2 `docs/java-validators/findings.md` N38).
- Files: `none`, `triangle`, and `arrow` once (cw/cx2
  `test/fixtures/ndex/a5bf5dc8-8ffb-11ef-b136-005056ae6f73.valid.cx2:29567`).

## 3. `COMPOUND_NODE_SHAPE`

- Desktop 3.10.5 export: `"COMPOUND_NODE_SHAPE":"ROUND_RECTANGLE"`
  (`../desktop-custom-graphics-names/bar.cx2:7`).
- Files: 12 occurrences, all `ROUND_RECTANGLE` (3 in `conformance/real/`, 9 in
  cw/cx2 `test/fixtures/`).
- Web: not in the converter table; Web drops it on import.
- ndex-object-model: accepts lowercase `round-rectangle`
  (`probes/scalars.cx2`).
- Desktop's allowed values: not determined. cx writes `vp.toSerializableString`
  (`cx:cxio/CxUtil.java:566`); the shape list sits in cytoscape-impl, not on
  disk.

## 4. Label rotation

- Web: `maxVal: 360` for both properties (`defaultVisualStyle.ts:150`, `:578`),
  read by the number editor (`web:features/Vizmapper/VisualPropertyRender/Number.tsx:42`).
  The node default is 360 (`defaultVisualStyle.ts:148`). Import parses any
  number (`cxVisualPropertyConverter.ts:291-301`). The renderer converts
  degrees to radians with no range check (`cyjsRenderUtil.ts:77-79`).
- ndex-object-model: accepts 720 and -720.
- Files: 0 and 360 only.
- Desktop: not determined.

## 5. `EDGE_STACKING_DENSITY`

- Web: not in the converter table.
- ndex-object-model: accepts 2.0.
- Files and Desktop export: 0.5 in every occurrence.
- Desktop's range: not determined (cytoscape-impl not on disk).

## 6. Label background shape

- Web: not in the converter table.
- ndex-object-model: accepts `ellipse`.
- Files: `none` (the Desktop export and 4 fixtures), `NONE` (1 NDEx HCX file),
  `round-rectangle` (cw/cx2
  `test/fixtures/ndex/d3030388-dcb7-11ee-867c-005056aecf54.valid.filters.cx2:409`).
- Desktop's value list: not determined.

## 7. Custom graphics position margins

`probes/` holds three files that differ only in the position's keys:

| File | Keys | 2.5.7 desktop | 3.0.6 ndex | 3.0.6 upload |
| --- | --- | --- | --- | --- |
| `cgpos-full.cx2` | all 5 | accept | accept | accept |
| `cgpos-no-margin-x.cx2` | no `MARGIN_X` | reject | reject | reject |
| `cgpos-no-margins.cx2` | no `MARGIN_X`, no `MARGIN_Y` | reject | reject | reject |

Each rejection reads:

```
Error parsing element in CX stream: Cannot invoke "java.lang.Number.floatValue()" because the return value of "java.util.Map.get(Object)" is null (through reference chain: org.ndexbio.cx2.aspect.element.core.CxVisualProperty["default"]->org.ndexbio.cx2.aspect.element.core.DefaultVisualProperties["node"]->org.ndexbio.cx2.aspect.element.core.VisualPropertyTable["NODE_CUSTOMGRAPHICS_POSITION_1"])
```

- Web: the API check `customGraphicsPositionProblem` requires finite
  `MARGIN_X` and `MARGIN_Y` (`validation.ts:331-336`). Import keeps the object
  as written (`cxVisualPropertyConverter.ts:414-426`).
- Files: 64 positions in 7 files; all 64 carry both margins.

## 8. `NODE_BORDER_WIDTH` of 0

- Web: default 0 (`defaultVisualStyle.ts:67`); a Web export writes 0
  (`multi-style.cx2:118`, `:227`, `:307`).
- NDEx files: 0 in 15 values of cw/cx2
  `test/fixtures/ndex/2496d8c5-5c74-11ec-b3be-0ac135e8bacf.valid.cx2`
  (first at `:2008`).
- ndex-object-model: accepts 0.0.

## 9. Desktop-only line styles

- What Desktop writes: not determined. cx passes
  `vp.toSerializableString(value)` to
  `CXToCX2VisualPropertyConverter.getNewEdgeOrNodePropertyValue`
  (`VisualPropertiesGatherer.java:458`). Defaults go through
  `convertEdgeOrNodeVPs` (`CxExporter.java:1601`, `:1654`). The `long_dash` to
  `dashed` and `dot` to `dotted` conversions on the page live in that
  converter, whose source is not on disk.
- Web: normalizes `dot` to `dotted` and `equal_dash`, `long_dash`, `dash_dot`
  to `dashed` (`web:models/VisualStyleModel/impl/enumValueNormalization.ts:30-38`).
  Any other value draws solid with the warning `unsupported-line-type`
  (`web:models/VisualStyleModel/impl/visualStyleWarnings.ts:129-157`).
- ndex-object-model: accepts `marquee_dash` and `zigzag`.
- Files: none of the 13 names occurs in any file.
- The page lists 12 for the border and 13 for the edge line (`parallel_lines`
  is edge only). It writes `Forward_slash` capitalized for the edge
  (`page.txt:1186`).
