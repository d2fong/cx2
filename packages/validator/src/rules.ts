// The rule table of the public CX2 spec (github.com/d2fong/cx2): the rules
// of the pages in spec/. One entry per `**<ID> — <title>:**`
// block. `text` holds the block's bullet lines verbatim, nested bullets with
// their indentation; tables, code and prose between them are left out.
// rules.test.ts re-extracts every block from the markdown and compares.

export type SpecPage =
  | 'core.md'
  | 'streamable.md'
  | 'extensions/hcx.md'
  | 'extensions/custom-graphics.md'

// MUST: the bullets hold a MUST or MUST NOT. SHOULD: they do not; a
// validator that cites the rule reports advice only.
export type SpecLevel = 'MUST' | 'SHOULD'

export interface SpecRule {
  readonly id: string
  readonly page: SpecPage
  // The page's `##` heading the rule sits under.
  readonly section: string
  readonly title: string
  readonly level: SpecLevel
  readonly text: readonly string[]
}

const CORE_NETWORK = {
  page: 'core.md',
  section: '2. The network',
} as const
const CORE_STYLE = { page: 'core.md', section: '3. The style' } as const
const CORE_FILE = { page: 'core.md', section: '4. The file' } as const
const STREAMABLE = { page: 'streamable.md', section: '3. Rules' } as const
const HCX_RULES = { page: 'extensions/hcx.md', section: '3. Rules' } as const
const CG_RULES = {
  page: 'extensions/custom-graphics.md',
  section: '3. Rules',
} as const

export const SPEC_RULES = [
  {
    id: 'NW-1',
    ...CORE_NETWORK,
    title: 'Node IDs',
    level: 'MUST',
    text: [
      '- Every node MUST have a unique integer `id`.',
      '- Allowed range: `-(2^53 - 1)` to `2^53 - 1` (`long`). This same range applies to edge `id`, edge `s`, edge `t`, and bypass `id`.',
    ],
  },
  {
    id: 'NW-2',
    ...CORE_NETWORK,
    title: 'Edge IDs',
    level: 'MUST',
    text: [
      '- Every edge MUST have a unique integer `id` among edges.',
      '- A node and an edge MAY share the same `id`.',
    ],
  },
  {
    id: 'NW-3',
    ...CORE_NETWORK,
    title: 'Edge endpoints',
    level: 'MUST',
    text: [
      '- Every edge MUST specify `s` (source) and `t` (target), each matching an existing node `id`.',
      '- Self-loops (`s == t`) and parallel edges (multiple edges between the same two nodes) are valid.',
    ],
  },
  {
    id: 'NW-4',
    ...CORE_NETWORK,
    title: 'Declarations',
    level: 'MUST',
    text: [
      '- Every attribute value MUST belong to a declared column (name and type).',
      '- Types are never inferred from values.',
      '- Unused declarations are valid; a document with no attribute values needs no declarations.',
    ],
  },
  {
    id: 'NW-5',
    ...CORE_NETWORK,
    title: 'Column types',
    level: 'MUST',
    text: [
      '- Every column type MUST be one of the ten types below (other names, such as `float`, are invalid):',
    ],
  },
  {
    id: 'NW-6',
    ...CORE_NETWORK,
    title: 'Type matching',
    level: 'MUST',
    text: [
      "- Every value MUST match its column's declared type:",
      '  - `integer` and `long` values MUST be whole numbers within range. `7.0` and `7e0` are whole numbers (`FL-9`).',
      '  - Numeric columns MUST NOT contain numeric strings.',
      '  - Lists MUST be flat and homogeneous.',
    ],
  },
  {
    id: 'NW-7',
    ...CORE_NETWORK,
    title: 'Null values',
    level: 'MUST',
    text: [
      '- A `null` table cell or network attribute means "no value" (equivalent to omitting the key; resolves to the column\'s default if one is declared under `NW-11`).',
      '- `null` MUST NOT be used for:',
      '  - a column declaration (`"score": null` in `attributeDeclarations`)',
      '  - a declared default value',
      '  - a list element',
      '  - a visual property value',
      '- **Exporter advice:** SHOULD omit the key instead of writing `null`.',
    ],
  },
  {
    id: 'NW-8',
    ...CORE_NETWORK,
    title: 'Column names',
    level: 'MUST',
    text: [
      '- Column names are case-sensitive (`score` and `Score` are distinct) and MUST be unique within one table.',
      '- **Exporter advice:** SHOULD avoid names that differ only by case (see Appendix A).',
    ],
  },
  {
    id: 'NW-9',
    ...CORE_NETWORK,
    title: 'Alias uniqueness',
    level: 'MUST',
    text: [
      '- Within one table, every column name and alias MUST resolve to exactly one column.',
      "- An alias MUST NOT equal another column's name or alias (it MAY equal its own column's name).",
    ],
  },
  {
    id: 'NW-10',
    ...CORE_NETWORK,
    title: 'Using aliases',
    level: 'MUST',
    text: [
      '- When a column declares an alias, element `v` objects MUST use the alias — the full column name is invalid in `v`.',
      '- Visual mappings still reference the full column name (section 3).',
    ],
  },
  {
    id: 'NW-11',
    ...CORE_NETWORK,
    title: 'Default values',
    level: 'MUST',
    text: [
      "- A declared default MUST match its column's type (`NW-6`, `NW-7`).",
      '- Any element omitting the column takes the default (`0`, `false`, and `""` are valid defaults).',
      '- A column with a default cannot represent "no value" on an element.',
    ],
  },
  {
    id: 'NW-12',
    ...CORE_NETWORK,
    title: 'Network columns',
    level: 'MUST',
    text: [
      '- Network column declarations MUST contain only a name and a type — aliases (`a`) and defaults (`v`) are invalid.',
    ],
  },
  {
    id: 'NW-13',
    ...CORE_NETWORK,
    title: 'Node positions',
    level: 'MUST',
    text: [
      '- Coordinates are optional per node; all present coordinates MUST be finite numbers:',
      '- **Coordinate system:** `x` increases right and `y` increases down, in the same units as size visual properties (e.g., a node at `x: 100` with `NODE_WIDTH: 40` spans `80` to `120`). The core does not define `z` direction or use.',
      '- **Streamability note:** Mixing positioned and unpositioned nodes is valid in core, but not streamable ([`streamable.md`](streamable.md), `SD-7`).',
    ],
  },
  {
    id: 'NW-14',
    ...CORE_NETWORK,
    title: 'Reserved column names',
    level: 'MUST',
    text: [
      '- The columns below are optional to declare, but if declared they MUST use the required type (checked by column name, not alias):',
      '- **Ordinary columns:** All other column names — including `id` (which lives inside `v` and never collides with the element `id`) and extension-prefixed names (`HCX::isRoot`) — MAY use any of the ten types.',
      '- **Exporter advice** (see Appendix A for tool behavior):',
    ],
  },
  {
    id: 'ST-1',
    ...CORE_STYLE,
    title: 'Allowed property names',
    level: 'MUST',
    text: [
      '- Visual property names MUST appear in the table below; any unrecognized property name is invalid. The empty name `""` is unrecognized.',
    ],
  },
  {
    id: 'ST-2',
    ...CORE_STYLE,
    title: 'Property groups',
    level: 'MUST',
    text: [
      '- Every visual property belongs to one group (`network`, `node`, or `edge`):',
      '  - `node` properties MUST appear only in node defaults, node mappings, or node bypasses.',
      '  - `edge` properties MUST appear only in edge defaults, edge mappings, or edge bypasses.',
      '  - `network` properties MUST appear only in network defaults.',
    ],
  },
  {
    id: 'ST-3',
    ...CORE_STYLE,
    title: 'Property value types',
    level: 'MUST',
    text: [
      '- Every visual property value MUST match its value type across defaults, mappings, and bypasses.',
      '- Enum lists below are fixed; unrecognized enum values are invalid.',
    ],
  },
  {
    id: 'ST-4',
    ...CORE_STYLE,
    title: 'Mapping types',
    level: 'MUST',
    text: [
      '- Every mapping MUST have `type` set to `PASSTHROUGH`, `DISCRETE`, or `CONTINUOUS`.',
    ],
  },
  {
    id: 'ST-5',
    ...CORE_STYLE,
    title: 'Allowed mappings per property',
    level: 'MUST',
    text: [
      '- A property MUST use only the mapping types listed in its row of the visual properties table.',
      '- Network properties MUST NOT have mappings.',
    ],
  },
  {
    id: 'ST-6',
    ...CORE_STYLE,
    title: 'Passthrough mappings',
    level: 'MUST',
    text: [
      "- Uses the element's column value directly as the visual property value.",
      '- MUST NOT include a `map` array.',
    ],
  },
  {
    id: 'ST-7',
    ...CORE_STYLE,
    title: 'Discrete mappings',
    level: 'MUST',
    text: [
      '- Maps distinct column values (`v`) to property values (`vp`).',
      '- Each column value `v` MUST appear at most once.',
      "- Each `vp` MUST match the property's value type (`ST-3`).",
    ],
  },
  {
    id: 'ST-8',
    ...CORE_STYLE,
    title: 'Continuous mappings',
    level: 'MUST',
    text: [
      '- Lists ordered numeric ranges covering every real number exactly once:',
      '  - MUST contain at least **two** ranges, in ascending order.',
      '  - The first range MUST omit `min` / `minVPValue`; the last range MUST omit `max` / `maxVPValue`.',
      '  - Every middle range MUST have both bounds, with `min <= max`.',
      "  - Each range's `max` MUST equal the next range's `min` (no gaps or overlaps).",
      "  - Every bound value (`minVPValue`, `maxVPValue`) MUST match the property's value type (`ST-3`).",
      '- At a shared boundary between adjacent ranges:',
    ],
  },
  {
    id: 'ST-9',
    ...CORE_STYLE,
    title: 'Unmatched mappings are valid',
    level: 'SHOULD',
    text: [
      '- A mapping that does not fit the data is valid; it simply does not apply, leaving the default in force:',
    ],
  },
  {
    id: 'ST-10',
    ...CORE_STYLE,
    title: 'Bypass targets and values',
    level: 'MUST',
    text: [
      '- Every bypass MUST reference an existing node or edge `id`.',
      '- Every property in a bypass MUST belong to the matching group (`ST-2`) and match its value type (`ST-3`).',
    ],
  },
  {
    id: 'ST-11',
    ...CORE_STYLE,
    title: 'Style resolution order',
    level: 'SHOULD',
    text: [
      '- For any element and visual property, the effective value is the first present in:',
      '- A document that needs identical rendering across tools SHOULD set every property it relies on in `default`.',
    ],
  },
  {
    id: 'ST-12',
    ...CORE_STYLE,
    title: 'Editor switches and view settings',
    level: 'MUST',
    text: [
      '- Every switch value MUST be a boolean (`true` or `false`; `"true"` is invalid):',
      '- Overridden defaults, mappings, and bypasses remain valid in the document and MUST be preserved on export.',
      '- **Exporter advice:** SHOULD write `nodeSizeLocked`, `arrowColorMatchesEdge` and `nodeCustomGraphicsSizeSync`.',
    ],
  },
  {
    id: 'FL-1',
    ...CORE_FILE,
    title: 'Top-level array and descriptor',
    level: 'MUST',
    text: [
      '- A document MUST be a non-empty JSON array.',
      '- Its first element MUST be the descriptor object containing `CXVersion`.',
      '- Bytes that decode under `FL-8` but are not one RFC 8259 JSON text break this rule. That covers an empty file, a syntax error, trailing content after the value, comments, trailing commas, single-quoted strings, and the `NaN`, `Infinity` and `-Infinity` tokens (RFC 8259, section 6).',
      '- Whitespace (space, tab, line feed, carriage return) MAY surround the value, in any amount.',
      '- A validator reports text that is not JSON as one `FL-1` error at path `""`. It checks no other rule of sections 2–5 on that document, since no value exists. `FL-8` is checked first, on the bytes.',
      "- **Exporter advice:** SHOULD write `CXVersion` as the descriptor's first key (see Appendix A).",
    ],
  },
  {
    id: 'FL-2',
    ...CORE_FILE,
    title: 'Aspect entries',
    level: 'MUST',
    text: [
      '- Every element after the descriptor MUST be a JSON object with exactly one key (the aspect name) whose value is a JSON array.',
    ],
  },
  {
    id: 'FL-3',
    ...CORE_FILE,
    title: 'Unique aspect names',
    level: 'MUST',
    text: [
      '- Each aspect name MUST appear at most once in the document.',
      '- Aspects MAY appear in any order in the core.',
    ],
  },
  {
    id: 'FL-4',
    ...CORE_FILE,
    title: 'Fixed-cardinality aspects',
    level: 'MUST',
    text: ['- When present, these aspects MUST hold the element count below:'],
  },
  {
    id: 'FL-5',
    ...CORE_FILE,
    title: 'No unknown keys on core objects',
    level: 'MUST',
    text: [
      '- Core objects defined by this specification MUST NOT contain unrecognized keys (except the `attributeDeclarations` element, which MAY contain keys for other aspect names).',
      '- Unknown keys are invalid on: descriptor, node, edge, column declaration, `visualProperties`, mapping, mapping `definition`, map entry, bypass, `visualEditorProperties`, `tableDisplayConfiguration`, and every object-valued visual property.',
    ],
  },
  {
    id: 'FL-6',
    ...CORE_FILE,
    title: 'Schema compliance and unique JSON keys',
    level: 'MUST',
    text: [
      '- Every object MUST match its table below and [`core.schema.json`](core.schema.json).',
      '- No JSON object MAY repeat a key.',
      '- Keys compare by code point after escapes are decoded: a key spelled with the `\\u` escape for 0069 then `d` is the same key as `"id"`. Validators MUST detect repeats from the text, not the parsed value.',
      '- Key order is not significant for validity. A round trip need not keep key order.',
      '- Each `pattern` in the schema is an ECMA-262 regular expression (JSON Schema 2020-12, section 6.4): `$` matches only at the end of the string, so `"2.0\\n"` does not match `^2\\.[0-9]+$`.',
      '- A validator in another language MUST give the ECMA-262 result. Python `re` and `java.util.regex` let `$` match before a final `\\n`: anchor with `\\Z` (Python) or `\\z` (Java), or reject a final newline in code.',
      '- Places where arbitrary keys ARE permitted:',
    ],
  },
  {
    id: 'FL-7',
    ...CORE_FILE,
    title: 'Status aspect',
    level: 'MUST',
    text: [
      '- `status` is optional in the core.',
      '- If present, every `status` element MUST have `"success": true`.',
      '- An element with `"success": false`, missing `success`, or non-boolean `success` is invalid (the writer reported an incomplete document).',
    ],
  },
  {
    id: 'FL-8',
    ...CORE_FILE,
    title: 'Character encoding',
    level: 'MUST',
    text: [
      '- A document MUST be encoded as UTF-8 with no byte order mark (RFC 8259, section 8.1).',
      '- The bytes MUST be well-formed UTF-8 (Unicode, table 3-7): overlong forms and encoded surrogates (`ED A0 80`) are invalid. UTF-16 and UTF-32 are invalid.',
      '- A `\\u` escape MUST NOT yield a lone surrogate: `"\\uD800"` is invalid; the escape pair for D83D then DE00 is one character (U+1F600). The escape for 0041 and the literal `A` are the same character.',
      '- Validators MUST inspect raw bytes to check this rule, and MUST check the first three bytes for a byte order mark before decoding.',
    ],
  },
  {
    id: 'FL-9',
    ...CORE_FILE,
    title: 'Numbers',
    level: 'MUST',
    text: [
      '- A JSON number denotes the IEEE 754 binary64 value nearest to its decimal text (RFC 8259, section 6). Every rule that reads a number reads that value.',
      '- `100`, `100.0` and `1e2` are the same value. `7.0` is a whole number, so it is a valid `integer` cell and a valid `id`.',
      '- Range checks apply to that value: `9007199254740993` reads as `9007199254740992`, which is outside the `long` range.',
      '- A number with no finite binary64 value (`1e400`) MUST NOT appear in a numeric column or as an `id`, `s` or `t`.',
      '- `-0` equals `0` for `id`, `s`, `t`, `integer` and `long` values and discrete map keys. A `double` cell MAY keep the sign.',
    ],
  },
  {
    id: 'FL-10',
    ...CORE_FILE,
    title: 'Nesting depth and size',
    level: 'MUST',
    text: [
      '- The top-level array sits at depth 1; a value inside an array or object at depth `d` sits at depth `d + 1`. No array or object MAY sit deeper than 64.',
      '- No limit applies to file size, element count or string length.',
      '- A validator that stops at a resource limit (memory, time) MUST report the limit, not that the document is invalid.',
      '- A streaming validator MUST still check `FL-6` repeated keys; it needs the keys of the open objects only.',
    ],
  },
  {
    id: 'UA-1',
    page: 'core.md',
    section: '5. Unknown aspects',
    title: 'Preserving unknown aspects',
    level: 'MUST',
    text: [
      '- Any aspect name not defined in this specification is valid if its array contains only JSON objects (any keys and values; an empty array `[]` is valid).',
      '- Scalar, `null`, or array elements inside an unknown aspect are invalid (enforced by the schema).',
      '- Importers MUST preserve unknown aspects; exporters MUST write them back unchanged.',
      '- **Exporter advice:**',
      '  - SHOULD give all elements of a given unknown aspect the same keys.',
      '  - Third-party extensions SHOULD prefix their aspect and column names (existing prefixes: `cy`, `cyWeb`, `HCX::`).',
      '- Unknown aspects are the only extension mechanism; core objects do not accept extra keys (`FL-5`).',
    ],
  },
  {
    id: 'EX-1',
    page: 'core.md',
    section: '6. Exporters and importers',
    title: 'Exporter validity',
    level: 'MUST',
    text: [
      '- An exporter MUST write a valid document.',
      '- **Exporter advice:** SHOULD also write `metaData` and `status` in streamable order (section 7), as NDEx and Cytoscape Desktop require them.',
    ],
  },
  {
    id: 'EX-2',
    page: 'core.md',
    section: '6. Exporters and importers',
    title: 'Importer acceptance',
    level: 'MUST',
    text: [
      '- An importer MUST accept every valid document and MUST NOT reject a valid document as invalid.',
      '- A missing `status` or `metaData` aspect, a `CXVersion` other than `"2.0"`, aspect order and key order are not grounds to refuse a valid document.',
      '- An importer that cannot hold some valid content MUST still accept the document and MUST report each part it did not keep (`EX-3`).',
      '- Appendix A lists tools that refuse valid documents. Each such refusal breaks this rule; the appendix records behaviour, it does not permit it.',
    ],
  },
  {
    id: 'EX-3',
    page: 'core.md',
    section: '6. Exporters and importers',
    title: 'What an importer keeps',
    level: 'MUST',
    text: [
      '- An importer MUST keep every model part above, with these exceptions:',
      '  - It MAY drop the view settings of `ST-12` (`NETWORK_CENTER_X_LOCATION`, `NETWORK_CENTER_Y_LOCATION`, `NETWORK_SCALE_FACTOR`, `tableDisplayConfiguration`).',
      '  - It MAY drop a part it cannot hold, and MUST then report each dropped part (`EX-2`). A silent drop breaks this rule.',
      '- An importer MUST keep a style value that an editor switch overrides (`ST-12`), and every visual property value whose type is "any (not read)".',
      '- An importer SHOULD keep node and edge order.',
    ],
  },
  {
    id: 'EX-4',
    page: 'core.md',
    section: '6. Exporters and importers',
    title: 'Absent values and defaults on import',
    level: 'MUST',
    text: [
      '- A `null` cell and an absent key are the same: the element has no value in that column (`NW-7`). An importer MUST NOT store `0`, `false`, `""` or any other value for it.',
      '- The resolved value of a cell is its value when present, else the column default when declared, else no value (`NW-11`).',
      '- An importer MUST NOT treat a falsy default (`0`, `false`, `""`) as no default.',
      '- An importer SHOULD keep a default as a column default rather than copy it into each element.',
      '- An absent editor switch resolves to its default in the `ST-12` table.',
    ],
  },
  {
    id: 'EX-5',
    page: 'core.md',
    section: '6. Exporters and importers',
    title: 'Round-trip invariants',
    level: 'MUST',
    text: [
      "- Let `M` be the model an importer reads from a valid document `D`, `D'` the document its exporter writes from `M`, and `M'` the model read from `D'`.",
      "- `D'` MUST be valid (`EX-1`).",
      "- `M'` MUST equal `M` part by part, compared as below:",
      '- Parts an importer dropped under `EX-3` and reported are left out of the comparison.',
      '- A round trip need not keep: key order, aspect order, number spelling, alias choice, `null` against absent, `metaData`, `status`, `hasFragments`.',
    ],
  },
  {
    id: 'SD-1',
    ...STREAMABLE,
    title: 'Terminal status aspect',
    level: 'MUST',
    text: [
      '- The last entry in the document MUST be `status`, holding exactly one element with `"success": true`.',
      '- No other entry MAY be `status`.',
      '- A writer that fails part-way ends with `"success": false` and an `error`; that document is invalid (`FL-7`).',
      '- A non-empty `error` with `"success": true` does not affect streamability. Validators report it as an `SD-1` diagnostic with severity `warning` ([`core.md`](core.md) section 1 "Diagnostics"). An empty `error` yields nothing.',
    ],
  },
  {
    id: 'SD-2',
    ...STREAMABLE,
    title: 'Metadata placement',
    level: 'MUST',
    text: [
      '- The document MUST contain one or two `metaData` entries:',
      '  - First entry: **pre-metadata**. Exporters SHOULD place it immediately after the descriptor (though a single `metaData` entry MAY appear anywhere before `status`).',
      '  - Second entry (optional): **post-metadata**, for writers that compute counts only at the end.',
      '- When two `metaData` entries are present, ONLY `status` MAY follow the second.',
    ],
  },
  {
    id: 'SD-3',
    ...STREAMABLE,
    title: 'Metadata elements',
    level: 'MUST',
    text: [
      '- Each `metaData` element MUST name one aspect; within a single `metaData` entry, an aspect name MUST appear at most once:',
      '- SD-3 applies to the first two `metaData` entries. A third entry breaks `SD-2`; its elements are not checked and state no counts.',
      '- When both pre- and post-metadata name the same aspect, the post-metadata entry replaces the pre-metadata entry.',
      '- Additional keys (such as CX1-era `version`, `idCounter`, `propertyCounter`, `consistencyGroup`) are valid.',
      '- An aspect does not require a `metaData` entry; readers count what they read.',
    ],
  },
  {
    id: 'SD-4',
    ...STREAMABLE,
    title: 'Accurate element counts',
    level: 'MUST',
    text: [
      '- Every `elementCount` MUST equal the actual number of elements the document holds for that aspect (`0` if the aspect is absent).',
      '- The actual number sums the arrays of every entry with that aspect name. A repeated aspect also breaks `SD-6`; the count still covers every entry.',
      '- `metaData` is derived data: exporters MUST recount on every write.',
      '- A `metaData` element without `elementCount` states no count and cannot violate this rule.',
    ],
  },
  {
    id: 'SD-5',
    ...STREAMABLE,
    title: 'Declarations before use',
    level: 'MUST',
    text: [
      '- `attributeDeclarations` MUST precede `networkAttributes`, `nodes`, and `edges` whenever those aspects use declared columns.',
      '- An aspect uses declared columns when one of its elements has a key that names a declared column of its table:',
      '  - `networkAttributes`: a key of the element names a column declared under `networkAttributes`.',
      "  - `nodes`, `edges`: a key of the element's `v` names a column declared under that aspect, or that column's alias `a`.",
      '- A key that names no declared column does not count; core rules cover it. A document without `attributeDeclarations` cannot break this rule.',
      '- No other ordering is required (`edges` MAY precede `nodes`; bypasses MAY precede their target elements).',
      '- **Exporter advice:** SHOULD write aspects in standard order: descriptor, `metaData`, `attributeDeclarations`, `networkAttributes`, `nodes`, `edges`, `visualProperties`, `nodeBypasses`, `edgeBypasses`, `visualEditorProperties`, other aspects, `status`.',
    ],
  },
  {
    id: 'SD-6',
    ...STREAMABLE,
    title: 'No fragments',
    level: 'MUST',
    text: [
      '- No aspect other than `metaData` MAY appear more than once.',
      '- `hasFragments` in the descriptor MUST be `false` or absent.',
    ],
  },
  {
    id: 'SD-7',
    ...STREAMABLE,
    title: 'Consistent node coordinates',
    level: 'MUST',
    text: [
      '- Either every node MUST have `x` and `y`, or no node MAY have them (narrowing core rule `NW-13`).',
      '- `z` is not constrained across nodes.',
      '- **Exporter advice:** Avoid fabricating `0, 0` coordinates for unpositioned nodes solely to satisfy this rule, as it destroys the distinction between positioned and unpositioned nodes.',
    ],
  },
  {
    id: 'HCX-1',
    page: 'extensions/hcx.md',
    section: '2. Declaration',
    title: 'Extension trigger',
    level: 'SHOULD',
    text: [
      '- A document is an HCX document if and only if its network attribute `ndexSchema` is the string `"hierarchy_v0.1"`.',
      '- No rule in this specification applies to any other document.',
      '- `ndexSchema` is read from the first element of the first `networkAttributes` entry.',
      '- **Validator advice:** SHOULD report stray `HCX::` column names in a non-HCX document as an informational note (not an error).',
      '- The note is not a validity result: one diagnostic with severity `info` per `HCX::` column declared in the network, node or edge table, and the HCX result stays `not-hcx`.',
    ],
  },
  {
    id: 'HCX-2',
    ...HCX_RULES,
    title: 'Model file count',
    level: 'MUST',
    text: [
      '- `HCX::modelFileCount` MUST be present, declared `integer` or `long`, and have a value of `2` or more.',
      '- Exporters MUST write an integer.',
      '- **Importer advice:** SHOULD accept a digits-only string (e.g., `"2"`) with a warning; the document remains invalid HCX.',
      '- The importer advice changes no validator result: a validator reports a string value as an `HCX-2` error.',
    ],
  },
  {
    id: 'HCX-3',
    ...HCX_RULES,
    title: 'Interaction network link',
    level: 'MUST',
    text: [
      '- `HCX::interactionNetworkUUID` MUST be present on the network and declared `string`.',
    ],
  },
  {
    id: 'HCX-4',
    ...HCX_RULES,
    title: 'Single root and edge direction',
    level: 'MUST',
    text: [
      '- Edges run from **parent** (`s`) to **child** (`t`).',
      '- Exactly one node MUST have zero incoming edges; that node is the **root**.',
      '- A node MAY have multiple parents (DAGs are valid).',
    ],
  },
  {
    id: 'HCX-5',
    ...HCX_RULES,
    title: 'Root flag (`HCX::isRoot`)',
    level: 'MUST',
    text: [
      '- `HCX::isRoot` is optional.',
      '- When present on a node, it MUST be a `boolean`:',
      '  - MUST NOT be `true` on any non-root node.',
      '  - MUST NOT be `false` on the root node.',
      '- With no single root (`HCX-4` broken), `true` breaks this rule only on a node with an incoming edge, and `false` is not checked.',
      '- **Exporter advice:** SHOULD write `HCX::isRoot` on every node.',
    ],
  },
  {
    id: 'HCX-6',
    ...HCX_RULES,
    title: 'Node column types',
    level: 'MUST',
    text: ['- When declared, each HCX node column MUST use the type below:'],
  },
  {
    id: 'HCX-7',
    ...HCX_RULES,
    title: 'Member columns required',
    level: 'MUST',
    text: [
      '- Node declarations MUST include `HCX::members` or `HCX::memberNames` (or both).',
      '- Every node MUST have a value in each declared member column (`[]` is a valid value).',
      '- A `null` member value is no value (`NW-7`), so it breaks this rule unless the column default supplies one.',
      '- When a node has both columns, readers use `HCX::members`.',
    ],
  },
  {
    id: 'HCX-8',
    ...HCX_RULES,
    title: 'Unique members per node',
    level: 'MUST',
    text: [
      '- Within any single node, `HCX::members` MUST NOT repeat an ID and `HCX::memberNames` MUST NOT repeat a name.',
      '- A validator reports one diagnostic per node and column, at the first repeat.',
    ],
  },
  {
    id: 'CG-1',
    page: 'extensions/custom-graphics.md',
    section: '2. Scope and declaration',
    title: 'Graphic names and types',
    level: 'MUST',
    text: [
      '- Every custom graphics value MUST use a `name` from the table below with its matching `type` (case-sensitive). Any other `name` is invalid.',
      '- Gradients use `"type": "chart"` (matching Desktop\'s format).',
      '- Java class names such as `org.cytoscape.cg.model.SVGCustomGraphics` and `org.cytoscape.cg.model.BitmapCustomGraphics` are invalid.',
      '- `{ "type": "none", "name": "none", "properties": {} }` is invalid; exporters MUST NOT write it (omit the property instead).',
      '- A value that breaks this rule gets no `CG-2` to `CG-5` check: its `properties` have no known meaning.',
      '- **Importer advice:** Readers encountering an unknown `name` SHOULD preserve it unchanged on export rather than dropping it.',
    ],
  },
  {
    id: 'CG-2',
    ...CG_RULES,
    title: 'Image properties',
    level: 'MUST',
    text: [
      '- Every `image` value MUST satisfy the `properties` schema below:',
      '- `id` MUST be an integer (strings such as `"7"` are invalid).',
      '- The `url` form in the table (`http://`, `https://`, `data:`) is its meaning, not a check: any non-empty string satisfies this rule.',
      '- **Exporter advice:** SHOULD NOT put a `url` containing a comma (such as a `data:` URI) in a default, bypass, or discrete value — Desktop splits on commas. Use a passthrough column for `data:` URIs.',
    ],
  },
  {
    id: 'CG-3',
    ...CG_RULES,
    title: 'Chart and gradient property types',
    level: 'MUST',
    text: [
      '- When present, each key in the table below MUST match its listed type. Unlisted keys are valid.',
      '- Colours MUST use `#RRGGBB`; numbers MUST be finite (strings like `"0.4"` or `"true"` are invalid).',
      '- Exporters MUST use the exact casing below (Cytoscape Web matches keys case-sensitively).',
      '- The hex digits of a `#RRGGBB` colour may be upper or lower case.',
      '- A listed key present with the wrong type breaks this rule only, including a key `CG-4` or `CG-5` requires.',
      '- A `cy_dataColumns` entry referencing an undeclared node column is valid (the chart has no value for it); validators SHOULD report it.',
      '- The report is a `CG-3` diagnostic with severity `warning`; it leaves the result `valid`.',
    ],
  },
  {
    id: 'CG-4',
    ...CG_RULES,
    title: 'Required chart keys',
    level: 'MUST',
    text: [
      '- Every chart (all 6 chart kinds; not gradients) MUST include both `cy_dataColumns` and `cy_colors`.',
      '- Neither list MAY be empty.',
      '- `cy_values` does not satisfy this rule in place of `cy_dataColumns`.',
      '- The lengths of `cy_dataColumns` and `cy_colors` are not required to match.',
      '- This rule fires on an absent key or `[]`. A present key that is not a list breaks `CG-3` only.',
    ],
  },
  {
    id: 'CG-5',
    ...CG_RULES,
    title: 'Required gradient keys',
    level: 'MUST',
    text: [
      '- Every gradient (`LinearGradient`, `RadialGradient`) MUST include both `cy_gradientFractions` and `cy_gradientColors`:',
      '  - Both arrays MUST have the same length, with at least **two** stops.',
      '  - Every fraction MUST lie between `0` and `1` inclusive, in strictly ascending order.',
      '- This rule fires on an absent key, unequal lengths, fewer than two stops, a fraction outside `0` to `1`, or fractions out of order. A present key that is not a list breaks `CG-3` only.',
    ],
  },
] as const satisfies readonly SpecRule[]

export type SpecRuleId = (typeof SPEC_RULES)[number]['id']

export const SPEC_RULE_BY_ID: ReadonlyMap<SpecRuleId, SpecRule> = new Map(
  SPEC_RULES.map((rule) => [rule.id, rule]),
)

// One finding of the spec validator (src/spec/). `path` is a JSON Pointer
// (RFC 6901) into the document; '' is the whole document.
export interface SpecDiagnostic {
  readonly rule: SpecRuleId
  readonly severity: 'error' | 'warning' | 'info'
  readonly path: string
  readonly message: string
}
