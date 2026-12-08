# Evidence

Material the spec pages cite. It is not part of the conformance cases.

| Folder | Holds | Cited by |
| --- | --- | --- |
| `desktop-image-import/` | 28 CX2 files loaded in Cytoscape Desktop 3.10.5 (cx-support 2.8.4) through CyREST. `files/` holds the inputs, `out/` the PNG exports, `www/` the served images. | `spec/extensions/custom-graphics.md`, rows marked "Measured" |
| `desktop-custom-graphics-names/` | Every custom graphics kind set through CyREST, exported and reloaded. `img/` holds the two images. | `spec/extensions/custom-graphics.md`, "Names Desktop writes and reads" |
| [`visual-styles-page/`](visual-styles-page/page.txt) | `page.txt`: the text of the page "CX2 Visual Styles" (2025-02-10, <https://cytoscape.org/cx/cx2/cx2-visual-styles/>), as read for the Desktop names, value conversions and `nodeImageFit`. | `spec/core.md`, "Sources" and section 3 |
| [`visual-styles-page/report.md`](visual-styles-page/report.md) | The nine visual property rows D-275 left open, checked against Cytoscape Web, cytoscape/cx and ndex-object-model, with proposed rulings. `probes/` holds 4 CX2 files and their ndex-object-model 2.5.7 and 3.0.6 results. | D-275 follow-up; no spec page yet |
| `fixtures/` | 25 synthetic fixtures of the `cx2` TypeScript package: 19 in `cx2/`, 6 in `hcx/`. Their names end in `.valid.cx2`; 15 are invalid under this draft. | `spec/core-decisions.md`, "Real files this draft makes invalid"; `spec/extensions/hcx.md` |

The Desktop output is as written, with two replacements: the run folder is
`/run/` and the home folder is `/home/user/`.
