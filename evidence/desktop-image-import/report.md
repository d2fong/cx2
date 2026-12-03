# Image custom graphics in CX2 imported into Cytoscape Desktop

## Environment

- Cytoscape Desktop 3.10.5 (/Applications/Cytoscape_v3.10.5), already running. Not 3.10.4.
- CX Support 2.8.4 (apps/cx-support-2.8.4.jar), cyREST 3.13.3.
- Import command: CyREST `network load file`. This is core-task `LoadNetworkFileTask`, the File > Import > Network from File path.
- The log shows `GenericReaderManager - Successfully found compatible ReaderFactory ...CytoscapeCx2NetworkReaderFactory` on every import.
- `network import file` is the table-import path. It picked the CX1 reader and failed with "Failed to import file as CX". Do not use it for CX2.
- Image server: python http.server on 127.0.0.1:18765. Its access log shows every fetch.
- Each test uses a unique query string, so each URL is new to Desktop. The pool lookup is keyed by URL (`CustomGraphicsManagerImpl.getCustomGraphicsBySourceURL`).
- Desktop was restarted twice, both for Q5. It was not restarted between the other tests. The pool held images from earlier passthrough tests (ids 3–6). This affects only the tests that look up by id. See t22.
- Sources: cytoscape-impl tag 3.10.5 (5bea04bf), cytoscape/cx tag v2.8.4 (c6abd54d), ndex-object-model tag v2.5.7 (fe5fdd73). cx 2.8.4 pins ndex-object-model 2.5.7.
- Files: `files/*.cx2`. PNG exports: `out/*.png`.

## Results

"Fetched" means the URL appears in the local server's access log. For https it means inferred from the image being painted.

| File | Variation | Loaded | Image shown | Fetched | VP value read back / exception |
| --- | --- | --- | --- | --- | --- |
| t01 | default, bitmap name, http | yes | no, "?" placeholder | no | `URLImageCustomGraphics,7,check.png?t=t01,bitmap image` |
| t02 | bypass on node A | yes | no, placeholder on A | no | same shape, id 7 |
| t03 | discrete value for cls=a | yes | no, placeholder on A | no | same shape, id 7 |
| t04 | passthrough, column = bare URL | yes | **yes** | yes (2 GETs) | `...,3,http://127.0.0.1:18765/check.png?t=t04,...` |
| t05 | passthrough, column = `name,id,url,tag` string | yes | no, nothing drawn | no | `NullCustomGraphics` |
| t06 | default, no url | yes | no, placeholder | no | `...,7,null,bitmap image` |
| t07 | default, no id | network only, **no view** | no | no | `NullPointerException: Network view is null.` |
| t08 | default, no tag | yes | no, placeholder | no | id 7 |
| t09 | default, id "abc" | network only, **no view** | no | no | `Network view is null.` |
| t10 | default, id "7" (string) | yes | no, placeholder | no | id 7 |
| t11 | discrete, no id | network only, **no view** | no | no | `Network view is null.` |
| t12 | bypass, no id | network only, **no view** | no | no | `Network view is null.` |
| t13 / t13b | default, https (wikimedia / raw.githubusercontent) | yes | no, placeholder | no | id 7 |
| t14 | passthrough, https wikimedia | yes | no | no | Null. Wikimedia returns 403 to a Java User-Agent (`curl -A Java/17` → 403) |
| t14b | passthrough, https raw.githubusercontent | yes | **yes** | yes | `...,6,https://raw.githubusercontent.com/...logo.png?t14b,...` |
| t15 | default, data:image/png;base64 | yes | no, placeholder | n/a | `...,7,png;base64,...`. The value is split at the data URI's comma. |
| t16 | passthrough, data:image/png;base64 | yes | **yes** | n/a | `...,4,file:/.../CytoscapeConfiguration/<sha256>.png` |
| t17 | default, SVG URL, name `org.cytoscape.cg.model.SVGCustomGraphics` | yes | no, nothing drawn | no | `NullCustomGraphics`. No factory has that key. |
| t18 | default, SVG URL, name `org.cytoscape.ding.customgraphics.image.SVGCustomGraphics` | yes | no, placeholder | no | `SVGCustomGraphics,7,check.svg?t=t18,...` |
| t19 | passthrough, SVG URL | yes | **yes** | yes | `SVGCustomGraphics,5,http://...check.svg?t=t19,...` |
| t20 | default, URL already in pool (t04's), id 7 | yes | **yes** | no (cached) | resolves to id 3 |
| t21 | default, pooled URL, no id | yes | **yes** | no | resolves to id 3. No exception. |
| t22 | default, **new** URL, id 3 | yes | **wrong image** (t04's) | no | `...,3,http://...t=t04,...` |
| t23 | default, pooled PNG URL, SVG class name | yes | **yes** | no | resolves to the bitmap id 3 |

No exception text appeared in framework-cytoscape.log for any row except t07, t09, t11 and t12.

## Q1. Which value kinds show an image for a new URL

- Default, bypass and discrete mapping values: **no**. Desktop never requests the URL and paints the "?" placeholder.
- Passthrough on a string column holding a bare URL, a data: URI or an SVG URL: **yes**. Desktop fetches the URL and adds the image to the pool.
- Passthrough on a column holding the serialized `class,id,url,tag` string: **no**. Desktop assigns `NullCustomGraphics`.

## Q2. Where default, bypass and discrete values stop

Call path, cytoscape-impl 3.10.5 unless marked:

1. `Cx2Importer.setNodeVPs` (cx v2.8.4, Cx2Importer.java:~684–690). Discrete values go through `addDiscreteMapping` (:~873–876). Both convert to CX1 text, then call `vp.parseSerializableString`.
2. `CustomGraphics.toCX1String` (ndex-object-model v2.5.7, CustomGraphics.java:50–53) builds `name + "," + id + "," + url + "," + tag`.
3. `CustomGraphicsVisualProperty.parseSerializableString` (CustomGraphicsVisualProperty.java:65–71) splits on ",". It picks the factory by an exact class-name key, then passes `id,url,tag` on.
4. `AbstractURLImageCustomGraphicsFactory.parseSerializableString` (AbstractURLImageCustomGraphicsFactory.java:58–86):
   - :66 `manager.getCustomGraphicsBySourceURL(url)` is a pool lookup only. When the URL is absent it returns null.
   - :67 `cg.setDisplayName` then throws NPE. The `catch (Exception)` at :70 swallows it.
   - :75 `Long.parseLong(imageId)`.
   - :76 `manager.getCustomGraphicsByID(id)` is a pool lookup by id.
   - :82 `createMissingImageCustomGraphics` creates a `MissingBitmapCustomGraphics`, which paints the "?" image.

Nothing on this path opens the URL. The missing graphic is retried only by `ReloadMissingImagesTask`. That task runs on `CustomGraphicsReadyToBeLoadedEvent`, which only `OpenSessionTask:135` and `OpenSessionCommandTask:156` fire (.cys open). The retry calls the same pool-only parse (`MissingBitmapCustomGraphics.reloadImage:63`). This is the source explanation of rows t01–t03.

Passthrough path: `CustomGraphicsTranslator.translateURL` (CustomGraphicsTranslator.java:67–129) opens the URL (:106) to read its content type. It then calls `factory.getInstance(url)`, which creates the graphic and adds it to the pool (BitmapCustomGraphicsFactory.java:80–97). Strings that are not URLs fall through to the `prefix:` checks (:40–57). A `class,id,url,tag` string matches none of them, so the result is null.

## Q3. Which fields Desktop needs

| Field | Missing or bad | Effect |
| --- | --- | --- |
| url | missing | Placeholder. Same as an unpooled URL. |
| id | missing or non-numeric | `Long.parseLong("null"/"abc")` throws NumberFormatException. **The whole view fails.** The network loads with no view. |
| id | numeric string "7" | Accepted. |
| tag | missing | No effect. |
| id | when the URL is pooled | Ignored. The URL lookup wins (t21). |

How the bad-id throw escapes, from source, matching what ran:
- `CytoscapeCx2NetworkReader.buildCyNetworkView` (cx v2.8.4, :50–57) catches it, logs `e.getMessage()` to logger "CX2 Importer" and returns null.
- That message did not appear in framework-cytoscape.log.
- The only visible error is the later `NullPointerException: Network view is null.` at `GenerateNetworkViewsTask.createNetworkView(GenerateNetworkViewsTask.java:190)`.

Pasted from the log (t07):

```
WARN  org.cytoscape.application.userlog - Attempting to get the visual style for a null network view; returning the default visual style.
WARN  org.cytoscape.application.userlog - Network view is null.
ERROR org.cytoscape.application.userlog - Exception executing task: Network view is null.
java.lang.NullPointerException: Network view is null.
	at org.cytoscape.view.vizmap.internal.NetworkVisualMappingManagerImpl.setVisualStyle(NetworkVisualMappingManagerImpl.java:145) ~[?:?]
	at org.cytoscape.task.internal.export.network.GenerateNetworkViewsTask.createNetworkView(GenerateNetworkViewsTask.java:190) ~[?:?]
	at org.cytoscape.task.internal.export.network.GenerateNetworkViewsTask.run(GenerateNetworkViewsTask.java:102) ~[?:?]
```

## Q4. Variations

| Variation | Default / bypass / discrete | Passthrough |
| --- | --- | --- |
| http vs https | Placeholder either way | Both work if the host serves Java's User-Agent. Wikimedia 403s it. |
| data: URI | Broken. The CX1 text is split on ",", which cuts the URI. | Works |
| PNG vs SVG | Placeholder either way | Both work |
| `org.cytoscape.cg.model.SVGCustomGraphics` | Null graphic. Not a factory key. | n/a |
| `org.cytoscape.ding.customgraphics.image.SVGCustomGraphics` | Placeholder | n/a |
| URL already in pool | **Shows**. Class name and id are ignored. | Shows |

The pool here was loaded by an earlier passthrough import, not through the Image Manager dialog. Both call `manager.addCustomGraphics(cg, url)` (from source, not run for the dialog).

Id collision (t22): a new URL whose id matches a pooled image paints that other image. Nothing warns.

## Q5. Desktop export round trip

| Exported network | What Desktop wrote for NODE_CUSTOMGRAPHICS_1 |
| --- | --- |
| t20, image resolved from pool | `{"type":"image","name":"...URLImageCustomGraphics","properties":{"tag":"bitmap image","url":"http://127.0.0.1:18765/check.png?t=t04","id":3}}` |
| t01, image unresolved | `{"type":"image","name":"...URLImageCustomGraphics","properties":{"tag":"bitmap image","url":"check.png?t=t01","id":7}}` |

- A resolved image exports with its full URL. It has the same shape as t01's input.
- An unresolved image exports its short display name as `url`, so the URL is lost.
  - Cause, from source: `MissingBitmapCustomGraphics` has no `sourceUrl`. `AbstractURLImageCustomGraphics.toSerializableString:64–68` falls back to `displayName`.
- Imported x-t20-pooled.cx2 into a restarted Desktop (new PID, 0 networks at start). The image **showed**. There was no fetch, and the value resolved to pool id 3.
- The restart did not empty the pool. Desktop keeps it in `$TMPDIR/cys-images` (1.png … 6.png plus image_metadata.props, written 16:40).
  - `RestoreImagesTask` reloads that directory at startup (CustomGraphicsManagerImpl.java:303, 410–413).
  - The source comment at :98–109 reads as if the directory is session-only, but it outlives a restart.
- A default with a new URL in the restarted Desktop (q5-fresh-t01-default) still painted the placeholder, with no fetch.
- Empty-pool run: Desktop was quit, `cys-images` was moved aside, and Desktop was started again. The pool directory was empty and there were 0 networks.
  - Imported x-t20-pooled.cx2 (q5-emptypool-desktop-export-import). **No image**: "?" placeholder, no request in the access log, no exception.
  - Read-back: `URLImageCustomGraphics,3,check.png?t=t04,bitmap image`, a missing graphic carrying the exported id 3.
  - **Conclusion: Desktop's own CX2 export cannot carry an image on its own.** It shows only where the URL is already in the pool.
- `cys-images` was restored afterwards.

## Q6. View value vs painting

- The graphic is on the view in every loaded case. CyREST read-back returns a `URLImageCustomGraphics` or `SVGCustomGraphics` value.
- For an unresolved URL that value is a `MissingBitmapCustomGraphics`, and Desktop paints its "?" image.
- `NullCustomGraphics` appears only for an unknown class name (t17) and an unparseable passthrough (t05, t14).
- Rendering is not the cause. Resolution stops before any image is loaded.

## Smallest image value that shows for a URL Desktop has not seen

None of the default, bypass or discrete forms shows. This held for every variation tried. The smallest form that shows is a passthrough on a string column:

```json
{"attributeDeclarations":[{"nodes":{"img":{"d":"string"}}}]}
{"nodes":[{"id":0,"v":{"img":"http://127.0.0.1:18765/check.png?t=t04"}}]}
"nodeMapping":{"NODE_CUSTOMGRAPHICS_1":{"type":"PASSTHROUGH","definition":{"attribute":"img","type":"string"}}}
```

The column value may be an http(s) URL, a `data:image/...;base64,` URI, or an SVG URL. It must not be the `class,id,url,tag` string.

## What an exporter must write

- To show an image in Desktop, write a passthrough mapping on a string column whose value is the URL or a data: URI.
- For a style default or a bypass, add a column holding the URL on each node that should show it, and map that column.
- Keep `id` numeric on every `type:"image"` value. A missing or non-numeric id costs the whole view, not only the image.
- Do not put data: URIs in default, bypass or discrete values. The comma split breaks them.
- Use the class name `org.cytoscape.ding.customgraphics.bitmap.URLImageCustomGraphics` or `org.cytoscape.ding.customgraphics.image.SVGCustomGraphics`. `org.cytoscape.cg.model.*` names have no factory.

## What cannot be fixed from the file

- Default, bypass and discrete image values never trigger a fetch. They show only if the URL is already in that Desktop process's pool.
- An id is looked up in the receiving Desktop's pool, so any id can collide with an unrelated image (t22).
- Desktop re-exports an unresolved image without its URL.
- Hosts that reject Java's default User-Agent fail even through passthrough.

## Not verified

- Image Manager dialog preload: not run. A passthrough import was used to fill the pool instead.
- Bypass round trip: the bypass PUT on t20 returned an empty body, and the export had no `nodeBypasses`. Not investigated.
- Passthrough with an empty or missing column value on some nodes: not run.
- Whether the "CX2 Importer" logger message reaches any log file: not found in framework-cytoscape.log. karaf.log not checked.
- Desktop 3.10.4: not run. All results are from 3.10.5.
