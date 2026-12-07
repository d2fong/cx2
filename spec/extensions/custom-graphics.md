# Custom Graphics Extension

Draft (`0.1.0-draft`, 2026-12-03). Unofficial — not reviewed by the Cytoscape or NDEx teams.

This specification defines the **Custom Graphics extension** for CX2 (section 8 of [`core.md`](../core.md)), using rule prefix `CG-` and conformance cases in `conformance/extensions/custom-graphics/`.

---

## 1. Purpose

Each node supports up to nine custom graphics (`NODE_CUSTOMGRAPHICS_1` through `NODE_CUSTOMGRAPHICS_9`): a **chart**, a **gradient**, or an **image**.

- [`core.md`](../core.md) defines the outer object shape (`type`, `name`, `properties`).
- This specification defines the allowed `properties` contents and the string formats accepted by passthrough mappings.
- **Reference tools:** Derived from Cytoscape Desktop 3.10 (6 charts, 2 gradients, images) and Cytoscape Web (pie/ring charts, images; full set on `next`). NDEx stores `properties` verbatim without interpreting it.

---

## 2. Scope and declaration

This extension has no document-level declaration — it applies to every `NODE_CUSTOMGRAPHICS_<i>` value (`<i>` from `1` to `9`) appearing in:
- `visualProperties` → `default.node`
- `visualProperties` → `nodeMapping` (`DISCRETE` map `vp` values)
- `nodeBypasses` → element `v`

A custom graphics value is a JSON object at one of these three places. No other place holds one:
- A `PASSTHROUGH` mapping holds no value. Its column strings follow "Passthrough columns (informative)" below, and no `CG-` rule checks them.
- A `CONTINUOUS` mapping of `NODE_CUSTOMGRAPHICS_<i>` is not read by this extension.
- A document with no value gets the custom graphics result `none` ([`core.md`](../core.md) section 8 "Reporting an extension result").

**CG-1 — Graphic names and types:**
- Every custom graphics value MUST use a `name` from the table below with its matching `type` (case-sensitive). Any other `name` is invalid.

| `name` | Required `type` | Kind | Drawn by |
| --- | --- | --- | --- |
| `org.cytoscape.PieChart` | `chart` | Pie chart | Desktop, Web |
| `org.cytoscape.RingChart` | `chart` | Ring chart | Desktop, Web |
| `org.cytoscape.BarChart` | `chart` | Bar chart | Desktop |
| `org.cytoscape.BoxChart` | `chart` | Box chart | Desktop |
| `org.cytoscape.HeatMapChart` | `chart` | Heat map | Desktop |
| `org.cytoscape.LineChart` | `chart` | Line chart | Desktop |
| `org.cytoscape.LinearGradient` | `chart` | Linear gradient | Desktop |
| `org.cytoscape.RadialGradient` | `chart` | Radial gradient | Desktop |
| `org.cytoscape.ding.customgraphics.bitmap.URLImageCustomGraphics` | `image` | Bitmap image | Desktop, Web |
| `org.cytoscape.ding.customgraphics.image.SVGCustomGraphics` | `image` | SVG image | Desktop, Web |

- Gradients use `"type": "chart"` (matching Desktop's format).
- Java class names such as `org.cytoscape.cg.model.SVGCustomGraphics` and `org.cytoscape.cg.model.BitmapCustomGraphics` are invalid.
- `{ "type": "none", "name": "none", "properties": {} }` is invalid; exporters MUST NOT write it (omit the property instead).
- A value that breaks this rule gets no `CG-2` to `CG-5` check: its `properties` have no known meaning.
- **Importer advice:** Readers encountering an unknown `name` SHOULD preserve it unchanged on export rather than dropping it.

---

## 3. Rules

Breaking a rule below makes the value **invalid custom graphics**; core CX2 validity is evaluated and reported separately (the `customGraphics` result, [`core.md`](../core.md) section 8 "Reporting an extension result"). The result is `invalid` when any value breaks a rule here or `CG-1`.

### Images

**CG-2 — Image properties:**
- Every `image` value MUST satisfy the `properties` schema below:

| Key | Required | Type | Meaning |
| --- | --- | --- | --- |
| `url` | yes | non-empty `string` | `http://` / `https://` URL, or a `data:` URI |
| `id` | yes | `integer` | Unique integer identifying each distinct image in the document |
| `tag` | no | `string` | Label (e.g., `bitmap image` or `vector image`). Exporters SHOULD write it. |

- `id` MUST be an integer (strings such as `"7"` are invalid).
- The `url` form in the table (`http://`, `https://`, `data:`) is its meaning, not a check: any non-empty string satisfies this rule.
- **Exporter advice:** SHOULD NOT put a `url` containing a comma (such as a `data:` URI) in a default, bypass, or discrete value — Desktop splits on commas. Use a passthrough column for `data:` URIs.

### Charts and gradients

**CG-3 — Chart and gradient property types:**
- When present, each key in the table below MUST match its listed type. Unlisted keys are valid.
- Colours MUST use `#RRGGBB`; numbers MUST be finite (strings like `"0.4"` or `"true"` are invalid).
- Exporters MUST use the exact casing below (Cytoscape Web matches keys case-sensitively).
- The hex digits of a `#RRGGBB` colour may be upper or lower case.
- A listed key present with the wrong type breaks this rule only, including a key `CG-4` or `CG-5` requires.

| Key | Type | Applies to | Meaning | Desktop default |
| --- | --- | --- | --- | --- |
| `cy_dataColumns` | `list_of_string` | charts | Node column names (by full name, not alias) | No data |
| `cy_values` | `list_of_number` | charts | Static values shared by all nodes | — |
| `cy_colors` | `list_of_colour` | all | One colour per value or colour-scale stop | From `cy_colorScheme` |
| `cy_colorScheme` | `string` | all | Colour scheme name | — |
| `cy_range` | `[number, number]` | charts | Min and max of range axis | From data |
| `cy_globalRange` | `boolean` | charts | Share `cy_range` across all nodes | `true` |
| `cy_autoRange` | `boolean` | charts | Editor computes `cy_range` automatically | — |
| `cy_orientation` | `HORIZONTAL`, `VERTICAL` | bar, box, heat map | Chart orientation | Chart default |
| `cy_rotation` | `ANTICLOCKWISE`, `CLOCKWISE` | pie, ring | Slice direction | `ANTICLOCKWISE` |
| `cy_startAngle` | `number` | pie, ring | Degrees (`0` at 3 o'clock) | `0` |
| `cy_holeSize` | `number` | ring | Hole radius as fraction of ring radius | `0.4` |
| `cy_type` | `GROUPED`, `STACKED`, `HEAT_STRIPS`, `UP_DOWN` | bar | Bar layout mode | `GROUPED` |
| `cy_separation` | `number` | bar | Gap between bars (`0` to `0.5`) | `0` |
| `cy_lineWidth` | `number` | line | Stroke width | `1` |
| `cy_itemLabels` | `list_of_string` | charts | One label per value | — |
| `cy_itemLabelsColumn`, `cy_domainLabelsColumn`, `cy_rangeLabelsColumn` | `string` | charts | Column holding labels | — |
| `cy_domainLabelPosition` | `STANDARD`, `DOWN_45`, `DOWN_90`, `UP_45`, `UP_90` | charts | Axis label angle | — |
| `cy_itemLabelFontSize`, `cy_axisLabelFontSize` | `integer` | charts | Font size | `1` |
| `cy_showItemLabels`, `cy_showDomainAxis`, `cy_showRangeAxis`, `cy_showRangeZeroBaseline` | `boolean` | charts | Visibility toggles | `false` |
| `cy_axisWidth`, `cy_borderWidth` | `number` | charts | Line width | `0.25` |
| `cy_axisColor`, `cy_borderColor` | `colour` | charts | Line colour | Dark grey |
| `cy_gradientFractions` | `list_of_number` | gradients | Stop positions (`0` to `1`) | — |
| `cy_gradientColors` | `list_of_colour` | gradients | Stop colours | — |
| `cy_angle` | `number` | linear gradient | Angle in degrees | `0` |
| `cy_radius` | `number` | radial gradient | Radius | `1` |

- A `cy_dataColumns` entry referencing an undeclared node column is valid (the chart has no value for it); validators SHOULD report it.
- The report is a `CG-3` diagnostic with severity `warning`; it leaves the result `valid`.

**CG-4 — Required chart keys:**
- Every chart (all 6 chart kinds; not gradients) MUST include both `cy_dataColumns` and `cy_colors`.
- Neither list MAY be empty.
- `cy_values` does not satisfy this rule in place of `cy_dataColumns`.
- The lengths of `cy_dataColumns` and `cy_colors` are not required to match.
- This rule fires on an absent key or `[]`. A present key that is not a list breaks `CG-3` only.

**CG-5 — Required gradient keys:**
- Every gradient (`LinearGradient`, `RadialGradient`) MUST include both `cy_gradientFractions` and `cy_gradientColors`:
  - Both arrays MUST have the same length, with at least **two** stops.
  - Every fraction MUST lie between `0` and `1` inclusive, in strictly ascending order.
- This rule fires on an absent key, unequal lengths, fewer than two stops, a fraction outside `0` to `1`, or fractions out of order. A present key that is not a list breaks `CG-3` only.

### Passthrough columns (informative)

A `PASSTHROUGH` mapping to `NODE_CUSTOMGRAPHICS_<i>` reads a `string` column (see [`core.md`](../core.md), `ST-9`). Unrecognized strings leave the default in force rather than causing an error:

| Column string form | Desktop | Cytoscape Web |
| --- | --- | --- |
| `http://` or `https://` URL | Fetches URL, draws it, and caches in image pool | Draws it |
| `data:` URI with `;` (e.g., `data:image/png;base64,…`) | Draws it | Draws it |
| `data:` URI without `;` (e.g., `data:image/svg+xml,…`) | Not recognized | Draws it |
| Inline SVG (`<svg…>…</svg>`) | Draws it | Draws if starting with `<svg` |
| `<name>:<json properties>` | Draws chart/gradient | Not read |
| Raw pie/ring `properties` JSON (no `name`) | Not read | Draws it (ring if `cy_holeSize` present) |
| Internal `name,id,url,tag` string | Draws nothing | Not read |
| `file:` or `blob:` URL | Reads `file:` as URL | Refused |
| Anything else, `""`, or absent | Uses default | Uses default |

- **Exporter advice:** SHOULD write an `http://`/`https://` URL or a `data:` URI with `;` in a passthrough column (this is also the only way an unpooled image displays in Desktop).

---

## 4. What a core-only tool sees

- Core validates only the outer shape (`type`, `name`, `properties`).
- `properties` is preserved unchanged on export.
- Tools that do not implement custom graphics draw the node without the graphic.

---

## Appendix: Reader behavior, Desktop evidence, and decisions

### What each reader does

| Case | Desktop | Cytoscape Web (`f3644c09`) |
| --- | --- | --- |
| `name` outside `CG-1` | Loads without error; draws nothing (measured) | Draws nothing |
| Bar, box, heat map, line, gradient | Draws it | Draws nothing (all 10 supported on `next`) |
| Unpooled image `url` in default/bypass/discrete | Draws `?` placeholder; never fetches URL (measured) | Draws URL |
| Pooled image `url` | Draws it; ignores `id` and `name` (measured) | Draws URL |
| Image `id` colliding with another pooled image | Draws the other image silently (measured) | Ignores `id` |
| Missing or non-numeric image `id` (unpooled) | Network loads with no view (`Network view is null.`) (measured) | Ignores `id` |
| `url` containing a comma (default/bypass/discrete) | Splits at comma; draws placeholder (measured) | Draws it |
| Unresolved image on export | Writes display name as `url` (URL lost) (measured) | — |
| `org.cytoscape.cg.model.SVGCustomGraphics` | Draws nothing (measured) | Not probed |
| Chart with no `cy_dataColumns` and no `cy_values` | Draws nothing | Draws nothing |
| Multiple slots used | Draws all | Draws first slot whose default/bypasses are pie, ring, or image |
| More than 16 slices | Draws all | Not supported |
| Scalar column in `cy_dataColumns` | One value | One value (missing = `0`) |
| List column in `cy_dataColumns` | One series per list column | Not read as list |
| Unknown key in `properties` | Dropped on export | Preserved |
| `{ "type": "none", "name": "none", "properties": {} }` | Read as no graphic | Internal empty-slot value; invalid (`C-Q2`, `VP9-NONE`) |

### Desktop 3.10.5 probe run (`evidence/desktop-custom-graphics-names/`)

Run 2026-12-03 via CyREST (`cx-support` 2.8.4):
- Across 13 exports, Desktop wrote only the 10 names in `CG-1` (`chart` for charts/gradients; `image` for images).
- Omitting a graphic as default/bypass/discrete omits the entry (CX2 has no "no graphic" value; `NullCustomGraphics` is never written — `CXToCX2VisualPropertyConverter.java:84-86`).
- Vector layers (`GradientOvalLayer`, `GradientRoundRectangleLayer`) abort export with `status.success: false` (`FL-7`).
- `enhancedGraphics` 1.5.5 reaches CX2 only via passthrough strings.
- Source notes: `CustomGraphics.java:45-62,88-114`, `AbstractURLImageCustomGraphicsFactory.java:75`, `PropertiesJsonDeserializer.java`, `AbstractChart.getData`, `cxVisualPropertyConverter.ts:141-172`, `customGraphicsImpl.ts`.

### Cytoscape Web `next` branch (`a2daeaf6`, from source)

| Behavior | `next` branch | Source |
| --- | --- | --- |
| Supported kinds | All 10 `CG-1` names | `chartSvg.ts:210-245`, `customGraphicsData.ts:30-44` |
| Wrong type / unknown enum | Treated as absent / default (no error) | `customGraphicsData.ts:66-108`, `chartSvg.ts` |
| Pie/ring without `cy_colors` | Draws uncolored slices (no `TypeError`) | `customGraphicsLayers.ts:192-195` |
| Unequal gradient arrays / no stops | Draws nothing | `chartSvg.ts:1322-1335` |
| `cy_values` & list columns | Supported (`cy_values` replaces `cy_dataColumns`) | `customGraphicsData.ts:112-115,150-158` |
| `cy_center` | `{ x, y }` or `[x, y]` box fractions | `chartSvg.ts:1387` |
| `NullCustomGraphics` / `type: "none"` | Read as no graphic / still in app model | `customGraphicsData.ts:32`, `CustomGraphicsType.ts:4-8` |

### Out of scope, decisions, and unverified items

- **Out of scope:** `enhancedGraphics` syntax (`piechart: attributelist="a,b"`), rendering details (scales, margins, palettes), and `NODE_CUSTOMGRAPHICS_SIZE_<i>` / `NODE_CUSTOMGRAPHICS_POSITION_<i>` (defined in core).
- **Decisions (2026-12-03):** `C-Q1` (unreadable/ignored values are invalid), `C-Q2` (`type: "none"` invalid), `C-Q3` (`url` and `id` required; `tag` optional), `C-Q4` (wrong type or enum invalid), `C-Q5` (`CG-1` name list fixed), `C-Q6` (comma URLs valid in core, exporter SHOULD NOT write them outside passthrough), `C-Q7` (`CG-4` requires `cy_dataColumns` and `cy_colors` on all 6 charts).
- **Readings from the cw/cx2 validator (2026-12-07, cw/cx2 decisions D-231 and D-233; not yet reviewed by the spec owner):** `C-R1` (own `customGraphics` result, `none` with no value; [`core.md`](../core.md) section 8), `C-R2` (`PASSTHROUGH` holds no value; `CONTINUOUS` is not read; section 2), `C-R3` (a `CG-1` failure stops the other checks on that value), `C-R4` (`url` form not checked; `CG-2`), `C-R5` (a wrong type is `CG-3` only; `CG-4` and `CG-5` fire on absent, empty, length, stop count, range and order), `C-R6` (the undeclared data column report is a `CG-3` warning), `C-R7` (colour hex digits in either case).
- **Real files checked:** `gal-filtered-chart.cx2`, `images.valid.cx2`, and `svg-passthrough.valid.cx2` all pass; none of the other 53 fixtures or 8 NDEx networks contain custom graphics.
- **Not verified:** Desktop image import was tested across 28 files (`evidence/desktop-image-import/`); chart/gradient rules and Cytoscape Web behavior were read from source, not executed; `cy_center` schema, `ColorUtil.parseColor` extensions, `ColorScheme.java` palette names, and UI-authored chart keys were not probed.
