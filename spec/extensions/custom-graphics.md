# Custom graphics extension

Draft, 2026-12-03. Not reviewed. "Decided" lists Dylan's rulings. "Open"
lists the questions with none yet.

This page follows the pattern of [`hcx.md`](hcx.md): four parts, a rule
prefix of its own (`CG-`), and cases in
`conformance/extensions/custom-graphics`.

## 1. Purpose

A node can draw up to nine custom graphics: a chart, a gradient or an image.
The core defines the property names and the outer shape of the value
([`core.md`](../core.md), "Value types"). This page defines `properties`,
which the core does not read, and the strings a passthrough column holds.

No published page defines `properties`. The source is the code of the two
tools that draw custom graphics:

| Tool | Draws | Source read |
| --- | --- | --- |
| Cytoscape Desktop 3.10 | Six charts, two gradients, images | cytoscape-impl 3.10.4 `org.cytoscape.cg`; cx-support 2.8.4; ndex-object-model 2.5.7 |
| Cytoscape Web | Pie chart, ring chart, images | `f3644c09`, `models/VisualStyleModel/impl` |

NDEx stores `properties` as it is and does not read it
(`CustomGraphics.java:45-47`).

## 2. Declaration

A document does not declare this extension. The page applies to each custom
graphics value and to nothing else.

A custom graphics value is a value of `NODE_CUSTOMGRAPHICS_<i>`, `<i>` 1 to
9, in one of three places:

- `visualProperties`, `default.node`.
- A `vp` of a discrete mapping in `nodeMapping`.
- `nodeBypasses`, an element's `v`.

**CG-1.** The `name` of a value selects its rules. A `name` in this table
has the `type` the table gives. A value with any other `name` is invalid.

| `name` | `type` | Kind | Drawn by |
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

- A gradient has `type` `chart`. Desktop writes it so.
- Desktop reads `type` to choose how it parses the value (`CustomGraphics.java:50-62`). An image with `type` `chart` draws nothing.
- Names are case-sensitive.
- The table is closed (C-Q5). Desktop 3.10.5 writes these ten names and no other.
- A tool that reads a value with another `name` SHOULD keep it and write it back unchanged. Invalid does not mean dropped.
- `org.cytoscape.cg.model.SVGCustomGraphics` and `org.cytoscape.cg.model.BitmapCustomGraphics` are Java class names, not names Desktop reads. Both are invalid.

## 3. Rules

A value that breaks a rule here is invalid custom graphics. The document is
still valid CX2 when it meets the core rules. A validator reports the two
results separately.

### Images

**CG-2.** An image has these `properties`.

| Key | Required | Type | Holds |
| --- | --- | --- | --- |
| `url` | yes | string, not empty | The image: an `http` or `https` URL, or a `data:` URI |
| `id` | yes | integer | A number that differs for each distinct image in the document |
| `tag` | no | string | A label. Desktop writes `bitmap image` or `vector image`. An exporter SHOULD write it. |

- Desktop parses `id` with `Long.parseLong` when it has no image for the URL (`AbstractURLImageCustomGraphicsFactory.java:75`). A missing `id` reaches it as the text `null`.
- Measured: a missing or non-numeric `id` on a default, bypass or discrete value leaves the network with no view. Desktop reports `Network view is null.`
- Measured: a missing `tag` changes nothing in Desktop. A missing `url` draws the "?" placeholder.
- Measured: Desktop accepts `id` as the string `"7"`. This page requires an integer; both exporters write one.
- An exporter SHOULD NOT write a `url` with a comma in a default, bypass or discrete value. Desktop splits the value at the comma. A `data:` URI belongs in a passthrough column.
- Cytoscape Web adds `id` and `tag` on export (`cxVisualPropertyConverter.ts:141-172`).
- A reader that cannot load the URL draws nothing or a placeholder. That is not a rule: see "What each reader does".

### Charts and gradients

**CG-3.** Each key in this table, when present, has the type the table gives.
A key not in the table is valid.

| Key | Type | On | Holds | Desktop's value when absent |
| --- | --- | --- | --- | --- |
| `cy_dataColumns` | list of string | charts | Node column names, read by name, not alias | No data |
| `cy_values` | list of number | charts | Values stated in the style, the same for every node | — |
| `cy_colors` | list of colour | all | One colour per value, or per stop of a colour scale | From `cy_colorScheme` |
| `cy_colorScheme` | string | all | Name of a colour scheme | — |
| `cy_range` | list of two numbers | charts | Lowest and highest value of the range axis | From the data |
| `cy_globalRange` | boolean | charts | Use `cy_range` for every node | `true` |
| `cy_autoRange` | boolean | charts | Desktop's editor computes `cy_range` | — |
| `cy_orientation` | `HORIZONTAL`, `VERTICAL` | bar, box, heat map | Direction of the chart | Chosen by the chart |
| `cy_rotation` | `ANTICLOCKWISE`, `CLOCKWISE` | pie, ring | Direction of the slices | `ANTICLOCKWISE` |
| `cy_startAngle` | number | pie, ring | Degrees, 0 at 3 o'clock | 0 |
| `cy_holeSize` | number | ring | Hole radius as a share of the ring radius | 0.4 |
| `cy_type` | `GROUPED`, `STACKED`, `HEAT_STRIPS`, `UP_DOWN` | bar | Bar layout | `GROUPED` |
| `cy_separation` | number | bar | Gap between bars, 0 to 0.5 | 0 |
| `cy_lineWidth` | number | line | Line width | 1 |
| `cy_itemLabels` | list of string | charts | One label per value | — |
| `cy_itemLabelsColumn`, `cy_domainLabelsColumn`, `cy_rangeLabelsColumn` | string | charts | A column that holds labels | — |
| `cy_domainLabelPosition` | `STANDARD`, `DOWN_45`, `DOWN_90`, `UP_45`, `UP_90` | charts | Angle of the axis labels | — |
| `cy_itemLabelFontSize`, `cy_axisLabelFontSize` | integer | charts | Font size | 1 |
| `cy_showItemLabels`, `cy_showDomainAxis`, `cy_showRangeAxis`, `cy_showRangeZeroBaseline` | boolean | charts | What to draw | `false` |
| `cy_axisWidth`, `cy_borderWidth` | number | charts | Line width | 0.25 |
| `cy_axisColor`, `cy_borderColor` | colour | charts | Line colour | Dark grey |
| `cy_gradientFractions` | list of number | gradients | Position of each stop, 0 to 1 | — |
| `cy_gradientColors` | list of colour | gradients | Colour of each stop | — |
| `cy_angle` | number | linear gradient | Degrees | 0 |
| `cy_radius` | number | radial gradient | Radius | 1 |

- A colour is the core colour value: `#RRGGBB`.
- A number is finite. `"0.4"` and `"true"` are invalid.
- `cy_values`, when not empty, replaces `cy_dataColumns` (`AbstractChart.getData`). Cytoscape Web does not read `cy_values`.
- A `cy_dataColumns` entry that names no declared node column is valid. The chart has no value for it. A validator SHOULD report it.
- Desktop matches keys without regard to case. An exporter MUST write the case in the table: Cytoscape Web matches it exactly.
- Desktop reads a key of the wrong type as absent and logs "Cannot parse JSON field" (`PropertiesJsonDeserializer.java`).
- `cy_center` of a radial gradient is not in the table. Its JSON shape was not read.

**CG-4.** Each of the six charts has `cy_dataColumns` and `cy_colors`.
Neither list is empty.

- `cy_values` does not replace `cy_dataColumns` for this rule. Cytoscape Web `f3644c09` does not read `cy_values`.
- The rule does not compare the number of colours with the number of columns.
- A chart Desktop's editor writes has both keys: all seven charts of `conformance/real/gal-filtered-chart.cx2` do.
- A chart set through CyREST with `cy_dataColumns` alone is exported without `cy_colors`. That export breaks this rule.
- Without `cy_colors`, Cytoscape Web `f3644c09` throws a TypeError on a pie or ring (`customGraphicsImpl.ts`, `computePieChartProperties`). Branch `next` draws slices with no colour set.
- Without data, both tools draw nothing.
- A gradient has neither key (CG-5).

**CG-5.** A gradient has `cy_gradientFractions` and `cy_gradientColors`.
They have the same length, two or more. The fractions rise from one stop to
the next and lie from 0 to 1.

### Passthrough columns

A passthrough mapping to `NODE_CUSTOMGRAPHICS_<i>` reads a `string` column
(core, "Passthrough column types"). This table states what "the value names
an image" means there. It adds no rule: a string in no form leaves the
default in force (ST-9).

| The string | Desktop | Cytoscape Web |
| --- | --- | --- |
| Starts with `http://` or `https://` | Fetches the URL to learn its type, then draws it and adds it to its image pool. Measured for PNG and SVG. A host that refuses the Java user agent draws nothing. | Draws it |
| A `data:` URI with a `;` after the type, such as `data:image/png;base64,…` | Draws it. Measured. | Draws it |
| The text `name,id,url,tag` Desktop uses inside a session | No graphic. Measured. | Not read |
| A `data:` URI without `;`, such as `data:image/svg+xml,…` | Not read as a data URI | Draws it |
| SVG text: holds `<svg` … `</svg>` | Draws it | Draws it when the string starts with `<svg` |
| A chart or gradient `name`, `:`, then `properties` as JSON text | Draws it | Not read |
| `properties` of a pie or ring chart as JSON text, no `name` | Not read | Draws it: a ring when `cy_holeSize` is present |
| Starts with `file:` or `blob:` | `file:` is read as a URL | Refused, with a log line |
| Anything else, the empty string, no value | The default | The default |

An exporter SHOULD write an `http` or `https` URL, or a `data:` URI with
`;`. Both tools draw those.

A passthrough column is the only form that shows an image in a Desktop
that has not seen the URL. An exporter that needs the image in Desktop
SHOULD write the URL to a `string` column and map the column. A default,
bypass or discrete image value shows in Desktop only when the URL is
already in that Desktop's image pool. Desktop's own export has the same
limit.

## 4. What a tool that does not know this page sees

- The core checks the outer shape: `type`, `name` and `properties`.
- `properties` is an object the tool keeps and writes back unchanged.
- A tool that draws none of the kinds draws the node without the graphic.

## What each reader does

Reader behaviour that is not a rule. A value that meets every rule can still
draw differently in two tools.

| Case | Desktop | Cytoscape Web |
| --- | --- | --- |
| A `name` not in the CG-1 table | Draws nothing: no factory has that id. Loads with no error. Measured. | Draws nothing |
| Bar, box, heat map, line, gradient | Draws it | Draws nothing |
| An image default, bypass or discrete value whose `url` is not in Desktop's image pool | Draws a "?" placeholder. Never requests the URL. Measured. | Draws the URL |
| The same, `url` already in the pool | Draws it. Ignores `id` and `name`. Measured. | Draws the URL |
| An image `id` that matches another pooled image, `url` not pooled | Draws the other image. No warning. Measured. | Does not read `id` |
| An image `id` missing or not numeric, `url` not pooled | The network loads with no view. Measured. | Does not read `id` |
| A `data:` URI, or any `url` with a comma, in a default, bypass or discrete value | Splits the value at the comma. Draws the placeholder. Measured. | Draws it |
| An image it could not resolve, on export | Writes the display name as `url`. The URL is lost. Measured. | — |
| An image `name` of `org.cytoscape.cg.model.SVGCustomGraphics` | No graphic: no factory has that key. Measured. | Not probed |
| A chart with no `cy_dataColumns` and no `cy_values` | Draws nothing | Draws nothing |
| More than one slot in use | Draws each | Draws the first slot whose default and bypasses are all pie, ring or image |
| More than 16 slices | Draws each | Not supported |
| A scalar column in `cy_dataColumns` | One value | One value; a missing value counts as 0 |
| A list column in `cy_dataColumns` | One series per list column | Not read as a list |
| An unknown key in `properties` | Dropped on export | Kept |
| `{ "type": "none", "name": "none", "properties": {} }` | Read as no graphic | Its own value for an empty slot. It can write one as a bypass. Invalid (C-Q2, core case `VP9-NONE`). |

## Names Desktop writes and reads

Run in Desktop 3.10.5 with cx-support 2.8.4 on 2026-12-03, through CyREST.
The report and files are in `evidence/desktop-custom-graphics-names/`.
Each export was confirmed as the CX2 writer from the log.

| Case | Result |
| --- | --- |
| Names written, over 13 exports | The ten names of CG-1 and no other |
| `type` written | `chart` for the six charts and both gradients; `image` for both images |
| No graphic as a default | The property is left out |
| A bypass that removes the default graphic on one node | No bypass is written. After import the node shows the default again. |
| A discrete mapping entry for no graphic | The entry is left out. After import the node shows the default. |
| `org.cytoscape.cg.model.NullCustomGraphics` | Never written (`CXToCX2VisualPropertyConverter.java:84-86`) |
| A name not in CG-1, on import | Loads with no error. Read as no graphic. |
| `org.cytoscape.PieChart` with `type` `foo`, on import | Draws the pie. The reader tests only whether `type` is `image`. The core makes `foo` invalid. |
| A vector layer (`org.cytoscape.cg.internal.vector.GradientOvalLayer` or `GradientRoundRectangleLayer`) set as a default | The export stops part-way and ends with `status` `success: false`. The command reports no error. The file is invalid (FL-7) and Desktop cannot import it. |
| enhancedGraphics 1.5.5, a core app | Its graphics reach CX2 only as passthrough column strings. As a default the string stores no graphic. |

- The exporter writes `type` `image` when Desktop's text starts with `org.cytoscape.ding.customgraphics.`, else `chart` when it has a colon, else it throws (`CustomGraphics.java:88-114`).
- CX2 has no value for "no graphic on this node". C-Q2 keeps it so. Desktop's export loses the same information.
- The vector layers were set through CyREST. Whether the Desktop UI offers them was not checked.

## Cytoscape Web, branch `next`

"Cytoscape Web" in the tables above is commit `f3644c09`. The `next` branch
(cw5-next, `a2daeaf6`) replaces its custom graphics code. Read from source,
not run.

| Case | Branch `next` | Source |
| --- | --- | --- |
| Kinds drawn | All ten names of CG-1 | `chartSvg.ts:210-245`, `customGraphicsData.ts:30-44` |
| A key of the wrong JSON type | Read as absent. No error. | `customGraphicsData.ts:66-108` |
| An enum value outside its list | Read as the key's default | `chartSvg.ts:288,341-344,484-487,844,1070` |
| A pie or ring with `cy_dataColumns` and no `cy_colors` | Draws slices with no colour set. No TypeError. | `customGraphicsLayers.ts:192-195` |
| Gradient lists of unequal length, or no stops | Draws nothing | `chartSvg.ts:1322-1335` |
| `cy_rotation` | Read: `CLOCKWISE`, else anticlockwise | `customGraphicsLayers.ts:199` |
| `cy_values` | Read. Replaces `cy_dataColumns`. | `customGraphicsData.ts:112-115` |
| A list column in `cy_dataColumns` | One series per list column | `customGraphicsData.ts:150-158` |
| `cy_center` | `{ x, y }` or `[x, y]`, fractions of the box | `chartSvg.ts:1387` |
| The name `org.cytoscape.cg.model.NullCustomGraphics` | Read as no graphic | `customGraphicsData.ts:32` |
| `type` `none` | Still in the app model | `CustomGraphicsType.ts:4-8` |

## Not covered

- Enhanced graphics strings such as `piechart: attributelist="a,b"`. They belong to the enhancedGraphics Desktop app, not to Desktop itself.
- How each chart is drawn: scales, margins, colours of a scheme.
- `NODE_CUSTOMGRAPHICS_SIZE_<i>` and `NODE_CUSTOMGRAPHICS_POSITION_<i>`. The core defines them.

## Open

None.

## Decided

| # | Question | Ruling (Dylan, 2026-12-03) |
| --- | --- | --- |
| C-Q1 | Which breaks make a value invalid: only one that throws in a reader, or also one a reader ignores? | Both. A value a reader ignores or cannot draw is invalid, as is one that throws. CG-1 to CG-5 all state validity. |
| C-Q2 | Is `{ "type": "none", "name": "none", "properties": {} }` valid? | No. `none` is a value of Cytoscape Web's app model, not of CX2. An exporter MUST NOT write it: it leaves the property out. The core stays as it is. |
| C-Q3 | Which of `url`, `id` and `tag` must an image carry? | `url` and `id`. `tag` is optional. A missing `id` leaves Desktop with no view; a missing `tag` changed nothing in the run. |
| C-Q6 | Is a `url` with a comma, such as a `data:` URI, valid in a default, bypass or discrete value? | Yes. No tool fails to load it and Cytoscape Web draws it. An exporter SHOULD NOT write it there. |
| C-Q4 | Is a value outside an enum list, or of the wrong JSON type, invalid? | Invalid (CG-3). Desktop and Cytoscape Web `next` both read it as absent and draw the default. |
| C-Q5 | Is a `name` outside the CG-1 table valid? | No. The table is closed. Desktop writes only these ten names, and every tool draws nothing for another. A reader keeps the value. |
| C-Q7 | Does CG-4 stay, when Cytoscape Web `next` no longer throws? | It widens. Every chart has `cy_dataColumns` and `cy_colors`. The reading that it covers all six charts, and that `cy_values` alone does not meet it, is the agent's. |

## Real files checked

| File | Holds | Result |
| --- | --- | --- |
| `conformance/real/gal-filtered-chart.cx2`, a Desktop export | Bar (2), heat map, pie, ring, box, line, linear gradient (2), bitmap image (2) | Valid |
| `evidence/fixtures/cx2/images.valid.cx2` | One bitmap image bypass | Valid |
| `evidence/fixtures/cx2/svg-passthrough.valid.cx2` | One SVG image bypass, one passthrough | Valid |

No other file of the 56 scanned holds a custom graphics value. None of the 8
NDEx networks checked has one.

## Not verified

- Images were run in Desktop 3.10.5 with cx-support 2.8.4 on 2026-12-03: 28 files through `network load file`. Rows marked "Measured" come from that run. The report and files are in `evidence/desktop-image-import/`.
- No chart or gradient rule was run in Desktop. No rule was run in Cytoscape Web, on either branch. Those come from reading source.
- What Desktop and Cytoscape Web `next` paint for a chart with no `cy_colors`. Neither fails; the screen was not checked.
- Charts set in the Desktop UI. The name run set every graphic through CyREST; UI-set charts carry more `properties` keys.
- Whether an app other than enhancedGraphics writes a `{type, name, properties}` value.
- Whether branch `next` writes a `none` bypass on export.
- The Image Manager dialog as a way to fill the pool. The run filled it with a passthrough import.
- A passthrough column with no value on some nodes, in Desktop.
- Whether Cytoscape Web's TypeError under CG-4 stops the network loading or only the chart.
- CG-5 against Desktop. Java's gradient paint rejects lists of unequal length and fractions that do not rise; where Desktop catches that was not read.
- Desktop's colour parser (`ColorUtil.parseColor`). It may read names and other forms that CG-3 rejects.
- The names `cy_colorScheme` takes. `CONTRASTING`, `MODULATED`, `RAINBOW`, `RANDOM` and `CUSTOM` are in `ColorScheme.java`; palettes add more.
- The JSON shape of `cy_center`.
- The Desktop source is tag 3.10.4, not 3.10.3.
- Whether Cytoscape Web writes a `none` bypass in practice. If it does, that is an export defect (C-Q2). `styleAspectBuilder.ts` writes every bypass without a filter; the UI path was not traced.
- Desktop's passthrough column forms come from `CustomGraphicsTranslator.java`. They were not run.
