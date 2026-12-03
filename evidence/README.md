# Evidence

Material the spec pages cite. It is not part of the conformance cases.

| Folder | Holds | Cited by |
| --- | --- | --- |
| `desktop-image-import/` | 28 CX2 files loaded in Cytoscape Desktop 3.10.5 (cx-support 2.8.4) through CyREST. `files/` holds the inputs, `out/` the PNG exports, `www/` the served images. | `spec/extensions/custom-graphics.md`, rows marked "Measured" |
| `desktop-custom-graphics-names/` | Every custom graphics kind set through CyREST, exported and reloaded. `img/` holds the two images. | `spec/extensions/custom-graphics.md`, "Names Desktop writes and reads" |
| `fixtures/` | 25 synthetic fixtures of the `cx2` TypeScript package: 19 in `cx2/`, 6 in `hcx/`. Their names end in `.valid.cx2`; 15 are invalid under this draft. | `spec/core-decisions.md`, "Real files this draft makes invalid"; `spec/extensions/hcx.md` |

The Desktop output is as written, with two replacements: the run folder is
`/run/` and the home folder is `/home/user/`.
