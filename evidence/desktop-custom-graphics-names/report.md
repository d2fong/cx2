# CX2 custom graphics names written and read by Cytoscape Desktop

## Environment

- Cytoscape Desktop 3.10.5 (`/Applications/Cytoscape_v3.10.5`, bundled JRE), macOS.
- CX Support 2.8.4, cyREST 3.13.3, enhancedGraphics 1.5.5 (all from `apps list installed`).
- Sources: cytoscape-impl tag `3.10.5` (5bea04b), cytoscape/cx tag `v2.8.4` (c6abd54), ndex-object-model tag `v2.5.7` (fe5fdd7), enhancedGraphics `master` (03d80e6, pom version 1.5.5).
- Export command: `POST /v1/commands/network/export {"network":"SUID:<n>","options":"CX2 JSON (*.cx2)","outputFile":...}`.
- CX2 writer confirmed per export by the log line `Exporting current network as CX2...` followed by `org.cytoscape.io.internal.cxio.CxExporter - Exporting network as subnetwork with CX IDs`.
- Import command: `POST /v1/commands/network/load file {"file":...}`. The log shows `CytoscapeCx2NetworkReaderFactory` selected.
- Network: 2 nodes (`n1` kind=x, `n2` kind=y), 1 edge, Double columns `a`, `b`; String columns `kind`, `imgurl`, `svgurl`, `eg`.
- Each case is a new style created with `POST /v1/styles`, applied with `GET /v1/apply/styles/<title>/<suid>`, then exported. One change per file.
- Images: a 32x32 PNG and an SVG generated locally (`img/probe.png`, `img/probe.svg`). No network fetch.
- Every graphic was set through CyREST. None was set through the Desktop UI.
- Files: this folder (`*.cx2`, `results.json`, `roundtrip.json`, `import_probes.json`).

## Table 1: registered factories (from source, cytoscape-impl 3.10.5)

All are registered by bundle `custom-graphics-internal` (`org.cytoscape.cg.internal.CyActivator`).

| Key matched by `parseSerializableString` | Class | Interface | Registered at |
| --- | --- | --- | --- |
| `org.cytoscape.PieChart` | `cg.internal.charts.pie.PieChartFactory` | CyCustomGraphics2Factory | `CyActivator.java:114` |
| `org.cytoscape.RingChart` | `cg.internal.charts.ring.RingChartFactory` | CyCustomGraphics2Factory | `:118` |
| `org.cytoscape.BarChart` | `cg.internal.charts.bar.BarChartFactory` | CyCustomGraphics2Factory | `:106` |
| `org.cytoscape.BoxChart` | `cg.internal.charts.box.BoxChartFactory` | CyCustomGraphics2Factory | `:110` |
| `org.cytoscape.HeatMapChart` | `cg.internal.charts.heatmap.HeatMapChartFactory` | CyCustomGraphics2Factory | `:126` |
| `org.cytoscape.LineChart` | `cg.internal.charts.line.LineChartFactory` | CyCustomGraphics2Factory | `:122` |
| `org.cytoscape.LinearGradient` | `cg.internal.gradient.linear.LinearGradientFactory` | CyCustomGraphics2Factory | `:136` |
| `org.cytoscape.RadialGradient` | `cg.internal.gradient.radial.RadialGradientFactory` | CyCustomGraphics2Factory | `:140` |
| `org.cytoscape.ding.customgraphics.bitmap.URLImageCustomGraphics` | `cg.internal.image.BitmapCustomGraphicsFactory` | CyCustomGraphicsFactory | `:71-74` |
| `org.cytoscape.ding.customgraphics.image.SVGCustomGraphics` | `cg.internal.image.SVGCustomGraphicsFactory` | CyCustomGraphicsFactory | `:76-79` |
| `org.cytoscape.cg.internal.vector.GradientOvalLayer` | `cg.internal.vector.GradientOvalFactory` | CyCustomGraphicsFactory | `:82-83` |
| `org.cytoscape.cg.internal.vector.GradientRoundRectangleLayer` | `cg.internal.vector.GradientRoundRectangleFactory` | CyCustomGraphicsFactory | `:85-86` |

Key rules:

- CyCustomGraphics2 key = `factory.getId()` = `FACTORY_ID` (`CustomGraphics2ManagerImpl.java:106`).
- CyCustomGraphics key = the `SUPPORTED_CLASS_ID` property, else `getSupportedClass().getName()` (`CustomGraphicsManagerImpl.java:124-127`).
- Bitmap and SVG keep legacy `org.cytoscape.ding.customgraphics.*` keys through `TYPE_NAMESPACE` constants (`BitmapCustomGraphics.java:21-23`, `SVGCustomGraphics.java:27-29`). Their Java classes are `org.cytoscape.cg.model.BitmapCustomGraphics` and `org.cytoscape.cg.model.SVGCustomGraphics`, which are not keys.
- The two vector layers have no `SUPPORTED_CLASS_ID`, so their key is the class name.
- Default image pool: none. Sample images were removed in 3.10 (`CyActivator.java:161`). The pool holds only images the user adds. A pool image is a `BitmapCustomGraphics` or `SVGCustomGraphics`, so it serializes under the two image keys above.
- Apps register more `CyCustomGraphicsFactory` services through the listener at `CyActivator.java:89-90` (see Q6).

## Table 2: kinds set and exported (run)

All set as the style default of `NODE_CUSTOMGRAPHICS_1` through `POST /v1/styles`, unless noted.

| File | Value sent | `type` written | `name` written | `properties` keys | After re-import (`load file`, read via CyREST) |
| --- | --- | --- | --- | --- | --- |
| pie.cx2 | `org.cytoscape.PieChart:{"cy_dataColumns":["a","b"]}` | chart | `org.cytoscape.PieChart` | cy_dataColumns | Same string. Real chart. |
| ring.cx2 | RingChart, same JSON | chart | `org.cytoscape.RingChart` | cy_dataColumns | Same. Real chart. |
| bar.cx2 | BarChart, same JSON | chart | `org.cytoscape.BarChart` | cy_dataColumns | Same. Real chart. |
| box.cx2 | BoxChart, same JSON | chart | `org.cytoscape.BoxChart` | cy_dataColumns | Same. Real chart. |
| heatmap.cx2 | HeatMapChart, same JSON | chart | `org.cytoscape.HeatMapChart` | cy_dataColumns | Same. Real chart. |
| line.cx2 | LineChart, same JSON | chart | `org.cytoscape.LineChart` | cy_dataColumns | Same. Real chart. |
| lineargradient.cx2 | `org.cytoscape.LinearGradient:{cy_angle, cy_gradientColors, cy_gradientFractions}` | chart | `org.cytoscape.LinearGradient` | cy_angle, cy_gradientFractions, cy_gradientColors | Same. Real gradient. |
| radialgradient.cx2 | `org.cytoscape.RadialGradient:{cy_center, cy_radius, ...}` | chart | `org.cytoscape.RadialGradient` | cy_radius, cy_gradientFractions, cy_center, cy_gradientColors | Same. Real gradient. |
| bitmap.cx2 | `org.cytoscape.ding.customgraphics.bitmap.URLImageCustomGraphics,0,file:/…/probe.png,` (image already in pool, see note 1) | image | `org.cytoscape.ding.customgraphics.bitmap.URLImageCustomGraphics` | url, tag, id | `…URLImageCustomGraphics,7,file:/…/probe.png,bitmap image`. Pool image resolved. |
| svg.cx2 | `org.cytoscape.ding.customgraphics.image.SVGCustomGraphics,0,file:/…/probe.svg,` | image | `org.cytoscape.ding.customgraphics.image.SVGCustomGraphics` | url, tag, id | `…SVGCustomGraphics,8,file:/…/probe.svg,vector image`. Pool image resolved. |
| gradient_oval.cx2 | `org.cytoscape.cg.internal.vector.GradientOvalLayer,0,Oval Gradient,` | — | — | — | Import fails (see below). |
| gradient_roundrect.cx2 | `org.cytoscape.cg.internal.vector.GradientRoundRectangleLayer,0,Round Rectangle Gradient,` | — | — | — | Import fails. |
| discrete_image_values.cx2 | Discrete on `kind`: x → bitmap, y → SVG | image (in `map[].vp`) | the two legacy image names | id, url, tag | Mapping restored with both images. |
| bypass_chart_on_null_default.cx2 | Default null; bypass on n1 via `PUT /v1/networks/<n>/views/<v>/nodes/<n1>?bypass=true` = RingChart | chart (in `nodeBypasses`) | `org.cytoscape.RingChart` | cy_dataColumns | n1 Ring chart, n2 null. |
| passthrough_urls.cx2 | Passthrough `imgurl` → CG_1, `svgurl` → CG_2 | — | — | — | Written as `{"type":"PASSTHROUGH","definition":{"attribute":"imgurl","type":"string"}}`. No `{type,name}` object. Restored. |

Note 1: `BitmapCustomGraphicsFactory.parseSerializableString` resolves only a URL already in the pool (`AbstractURLImageCustomGraphicsFactory.java:58-80`). The images entered the pool through the passthrough style above. The id in the string sent (0) is replaced by the pool id (7, 8).

Note 2: `properties` hold only the keys the value carried. A chart set in the UI editor would carry more keys (colors, scheme, and so on). Not run.

### Vector layers break the CX2 export

The default was set (read back as `org.cytoscape.cg.internal.vector.GradientOvalLayer,0,Oval Gradient,vector image, gradient`). The export command returned `{"data":{"file":…},"errors":[]}`. The file ends early, with no `visualProperties` or bypass aspects, and this last element:

```
{"success":false,"error":"Failed to create cx network: Failed to Convert visual property NODE_CUSTOMGRAPHICS_1. Cause: Invalid CX1 string value for custom graphics: org.cytoscape.cg.internal.vector.GradientOvalLayer,0,Oval Gradient,vector image, gradient"}
```

The round-rectangle layer gives the same result with its own string. Re-import fails: `Error parsing element in CX stream: Expected the start of an array ('['`.

The two vector layers do not appear in the 3.10.5 image chooser as far as I know; this is unconfirmed, since the UI was not opened. They were set through CyREST.

## Table 3: "no graphic" (run)

| Case | How set | Written | After re-import |
| --- | --- | --- | --- |
| a. Default left at no graphic | Default `org.cytoscape.cg.model.NullCustomGraphics,0,[ Remove Graphics ],` (null_default.cx2) | `NODE_CUSTOMGRAPHICS_1` left out of `default.node`. | Default reads NullCustomGraphics. Same as before. |
| b. Chart default, bypass removes it on n1 | Default PieChart. Bypass n1 = NullCustomGraphics. Read back before export: NullCustomGraphics (bypass_null_on_chart_default.cx2) | Default Pie written. No `nodeBypasses` entry for n1. | n1 shows **Pie**. The bypass is lost. |
| c. Discrete maps y → no graphic | Default Pie. Discrete `kind`: x → BarChart, y → NullCustomGraphics (discrete_null_value.cx2) | `map` holds only `{"v":"x","vp":{BarChart}}`. The y entry is dropped. | Mapping has x only. n2 falls back to the **Pie** default instead of no graphic. |

No export contained `org.cytoscape.cg.model.NullCustomGraphics`. No export contained a `type` other than `chart` or `image`.

## Distinct `name` values observed in exports

1. `org.cytoscape.PieChart`
2. `org.cytoscape.RingChart`
3. `org.cytoscape.BarChart`
4. `org.cytoscape.BoxChart`
5. `org.cytoscape.HeatMapChart`
6. `org.cytoscape.LineChart`
7. `org.cytoscape.LinearGradient`
8. `org.cytoscape.RadialGradient`
9. `org.cytoscape.ding.customgraphics.bitmap.URLImageCustomGraphics`
10. `org.cytoscape.ding.customgraphics.image.SVGCustomGraphics`

These are the ten names already in the spec. No other name was written.

## Names that exist in source and were not observed

| Name | Why not written |
| --- | --- |
| `org.cytoscape.cg.internal.vector.GradientOvalLayer` | Export aborts (run). |
| `org.cytoscape.cg.internal.vector.GradientRoundRectangleLayer` | Export aborts (run). |
| `org.cytoscape.cg.model.NullCustomGraphics` | Converter returns null, so the property is omitted (run, and `CXToCX2VisualPropertyConverter.java:84-86`). |
| `org.cytoscape.ding.customgraphics.NullCustomGraphics` | Legacy null name. Also mapped to null (`:84`). From source, not run. |
| `org.cytoscape.cg.model.BitmapCustomGraphics`, `org.cytoscape.cg.model.SVGCustomGraphics` | Java class names. Serialization uses the legacy `TYPE_NAMESPACE` names instead. |
| enhancedGraphics classes (`edu.ucsf.rbvi.enhancedGraphics.internal.…`) | See Q6. |

## Names Desktop reads back (run, hand-edited copies of pie.cx2)

| `NODE_CUSTOMGRAPHICS_1` default in file | Result after `load file` |
| --- | --- |
| Any of the 8 chart/gradient names, type chart | Real graphic. |
| Either legacy image name, URL in pool | Real image. |
| `…bitmap.URLImageCustomGraphics`, URL not in pool (`file:/nonexistent/x.png`, id 999) | `…URLImageCustomGraphics,999,x.png,bitmap image`. Per source this is a `MissingBitmapCustomGraphics` ("?" placeholder). Placeholder not seen on screen. |
| `org.cytoscape.cg.model.SVGCustomGraphics`, type image | NullCustomGraphics. |
| `org.cytoscape.cg.model.BitmapCustomGraphics`, type image | NullCustomGraphics. |
| `org.cytoscape.cg.model.NullCustomGraphics`, type image | NullCustomGraphics. |
| `org.cytoscape.cg.internal.vector.GradientOvalLayer`, type chart | NullCustomGraphics. |
| `org.example.Unknown`, type chart | NullCustomGraphics. |
| `edu.ucsf.rbvi.enhancedGraphics.internal.charts.pie.PieChart`, type chart | NullCustomGraphics. |
| `org.cytoscape.PieChart` with `type: "foo"` | **Real Pie chart.** The reader ignores `type` unless it equals `image`. |

No unknown name failed the import. Each one became NullCustomGraphics without an error.

## Exporter rule for `type` and `name`

Call path (export):

1. `CxExporter.writeCX2VisualProperties` (cx `CxExporter.java:1516`) collects defaults through `VisualPropertiesGatherer.getDefaultPropertyAsString`, which calls `vp.toSerializableString(value)`.
2. Each value is a CX1 string from `AbstractCustomGraphics2.toSerializableString` (`<FACTORY_ID>:<JSON>`, cytoscape-impl `AbstractCustomGraphics2.java:150-162`) or `AbstractDCustomGraphics.makeSerializableString` (`<typeFullName>,<id>,<name>,<tags>`, `AbstractDCustomGraphics.java:124-145`).
3. `CXToCX2VisualPropertyConverter.convertEdgeOrNodeVPs` (ndex-object-model `CXToCX2VisualPropertyConverter.java:320`) applies `nodeImageCvtr` (`:82-89`) to `NODE_CUSTOMGRAPHICS_1..9` (`:195-196`).
4. `nodeImageCvtr` returns null for strings starting `org.cytoscape.ding.customgraphics.NullCustomGraphics,` or `org.cytoscape.cg.model.NullCustomGraphics,`. A null result is not put in the table (`:297-298`).
5. Otherwise `CustomGraphics.createFromCX1Value` (`CustomGraphics.java:88-114`) decides.
6. Discrete mapping entries go through `getNewEdgeOrNodePropertyValue` (cx `VisualPropertiesGatherer.java:458`). A null result drops the entry.
7. Bypasses go through `convertEdgeOrNodeVPs` (`VisualPropertiesGatherer.java:719`). A null result leaves the node without a bypass.

Rule in `createFromCX1Value`:

- Starts with `org.cytoscape.ding.customgraphics.` → `type: "image"`. `name` = text before the first comma. `properties` = `{id, url, tag}` from comma fields 2-4.
- Otherwise it must contain `:` → `type: "chart"`. `name` = text before the first colon. `properties` = parsed JSON after it.
- Neither → `NdexException("Invalid CX1 string value for custom graphics: …")`. The writer emits a truncated file with `{"success":false,…}`, and the export command still reports success.

Gradients get `type: "chart"`. Every CyCustomGraphics2 does.

Import path: `Cx2Importer` (cx `Cx2Importer.java:593, 684`) → `CX2ToCXVisualPropertyConverter` (`:143`) → `CustomGraphics.toCX1String` (`CustomGraphics.java:50-62`). `type == "image"` builds `name,id,url,tag`. Any other `type` builds `name:JSON`. Then `CustomGraphicsVisualProperty.parseSerializableString` looks the key up and returns NullCustomGraphics when no factory matches.

## Q6: enhancedGraphics

- Installed as a core app: enhancedGraphics 1.5.5 (`/Applications/Cytoscape_v3.10.5/apps/enhancedGraphics-1.5.5.jar`).
- It registers 9 `CyCustomGraphicsFactory` services with no `SUPPORTED_CLASS_ID` (enhancedGraphics `CyActivator.java:46-68`). Keys are class names under `edu.ucsf.rbvi.enhancedGraphics.internal`:

| Prefix | Key class |
| --- | --- |
| `lingrad`, `radgrad` | `gradients.linear.LinearGradientCustomGraphics`, `gradients.radial.RadialGradientCustomGraphics` |
| `piechart`, `barchart`, `linechart` | `charts.pie.PieChart`, `charts.bar.BarChart`, `charts.line.LineChart` |
| `stripechart`, `heatstripchart`, `circoschart` | `charts.stripe.StripeChart`, `charts.heatstrip.HeatStripChart`, `charts.circos.CircosChart` |
| `label` | `charts.label.Label` |

- Every factory's `parseSerializableString` returns null (`PieChartFactory.java:25` and siblings), so a serialized value cannot be read back.
- Every graphic's `toSerializableString` is `<id>,<displayName>` with no class prefix (`StripeChart.java:90` and siblings), so a serialized value could not name the class anyway. From source, not run.
- Run, passthrough: column `eg` = `piechart: attributelist="a,b" colorlist="red,blue"`, passthrough to CG_1 (eg_passthrough.cx2). Written as `{"type":"PASSTHROUGH","definition":{"attribute":"eg","type":"string"}}`. The column string goes in `nodes[].v.eg`.
- Run, as default: the same string sent as a default (eg_as_default.cx2). Desktop stored NullCustomGraphics, and the export omits the property.
- Finding: enhancedGraphics graphics reach CX2 only as passthrough column strings. None appeared as `{type, name, properties}`.
- Not checked: whether an EG graphic can enter a default, bypass or discrete value through the UI. If it could, `<id>,<displayName>` has no colon, so per the rule above the export would abort as the vector layers do. From source, not run.

## Not verified

- Charts, gradients and images set through the Desktop UI. Everything here was set through CyREST. UI-set charts would carry more `properties` keys.
- Whether the vector layers can be picked in the 3.10.5 UI.
- On-screen rendering: no screenshot. "Real graphic" means CyREST read back the factory's own serialization, not NullCustomGraphics.
- The "?" placeholder for an image missing from the pool. Inferred from `MissingBitmapCustomGraphics` in source.
- Re-import in a fresh Desktop session, where the pool lacks the images. All re-imports ran in the session that loaded them.
- Edge custom graphics: no `EDGE_CUSTOMGRAPHICS*` property in `DVisualLexicon.java` (ding-impl 3.10.5); only `NODE_CUSTOMGRAPHICS_1..9` (`:160` onward). From source, not run.
- Continuous mappings to custom graphics. Not attempted.
- Vector layers inside a discrete mapping or a bypass. By the rule above the export would abort. From source, not run.
- CX1 export. Out of scope.
- One reading in eg_passthrough: `GET …/nodes/<n1>/NODE_CUSTOMGRAPHICS_1` returned the bitmap from the previous style instead of the EG chart. Suspected stale view value right after apply. The export itself is unaffected.

## Run notes

- Desktop hung once after `GET /v1/styles/visualproperties/NODE_CUSTOMGRAPHICS_1/values` returned a ClassCastException (`BitmapCustomGraphics cannot be cast to VisualPropertyValue`). Cause not confirmed. I killed and relaunched it.
- Desktop was quit from its own menu at 17:18 local (`#CiaoBello` in the log), and I relaunched it. Pre-quit files were kept. The probe network was rebuilt and the remaining cases ran on the new instance.
- Desktop's image pool and configuration were not moved or deleted. Two generated images were added to the running session's pool.
- Desktop is still running, with probe networks and `cg_*` styles loaded.
