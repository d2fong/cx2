// The custom graphics extension of the spec validator (T201): CG-1..CG-5 of
// test/conformance/spec/extensions/custom-graphics.md. A custom graphics
// value is the value of NODE_CUSTOMGRAPHICS_1..9 in `default.node`, in a
// DISCRETE `nodeMapping` map `vp`, or in a `nodeBypasses` element `v`.
// A PASSTHROUGH mapping holds no value, so it is not checked. Core checks
// the outer shape; a value that is not an object is left to core.

import type { SpecDiagnostic, SpecRuleId } from './rules.ts'

/** `none`: the document holds no custom graphics value. */
export type CustomGraphicsResult = 'valid' | 'invalid' | 'none'

type Json = Record<string, unknown>

const SLOT = /^NODE_CUSTOMGRAPHICS_[1-9]$/

const CHARTS = new Set([
  'org.cytoscape.PieChart',
  'org.cytoscape.RingChart',
  'org.cytoscape.BarChart',
  'org.cytoscape.BoxChart',
  'org.cytoscape.HeatMapChart',
  'org.cytoscape.LineChart',
])

const GRADIENTS = new Set([
  'org.cytoscape.LinearGradient',
  'org.cytoscape.RadialGradient',
])

const IMAGES = new Set([
  'org.cytoscape.ding.customgraphics.bitmap.URLImageCustomGraphics',
  'org.cytoscape.ding.customgraphics.image.SVGCustomGraphics',
])

const COLOUR = /^#[0-9A-Fa-f]{6}$/

type KeyType =
  | 'string'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'colour'
  | 'list_of_string'
  | 'list_of_number'
  | 'list_of_colour'
  | 'range'
  | readonly string[]

/** CG-3: the type of each listed chart and gradient key. */
const KEY_TYPES: Readonly<Record<string, KeyType>> = {
  cy_dataColumns: 'list_of_string',
  cy_values: 'list_of_number',
  cy_colors: 'list_of_colour',
  cy_colorScheme: 'string',
  cy_range: 'range',
  cy_globalRange: 'boolean',
  cy_autoRange: 'boolean',
  cy_orientation: ['HORIZONTAL', 'VERTICAL'],
  cy_rotation: ['ANTICLOCKWISE', 'CLOCKWISE'],
  cy_startAngle: 'number',
  cy_holeSize: 'number',
  cy_type: ['GROUPED', 'STACKED', 'HEAT_STRIPS', 'UP_DOWN'],
  cy_separation: 'number',
  cy_lineWidth: 'number',
  cy_itemLabels: 'list_of_string',
  cy_itemLabelsColumn: 'string',
  cy_domainLabelsColumn: 'string',
  cy_rangeLabelsColumn: 'string',
  cy_domainLabelPosition: ['STANDARD', 'DOWN_45', 'DOWN_90', 'UP_45', 'UP_90'],
  cy_itemLabelFontSize: 'integer',
  cy_axisLabelFontSize: 'integer',
  cy_showItemLabels: 'boolean',
  cy_showDomainAxis: 'boolean',
  cy_showRangeAxis: 'boolean',
  cy_showRangeZeroBaseline: 'boolean',
  cy_axisWidth: 'number',
  cy_borderWidth: 'number',
  cy_axisColor: 'colour',
  cy_borderColor: 'colour',
  cy_gradientFractions: 'list_of_number',
  cy_gradientColors: 'list_of_colour',
  cy_angle: 'number',
  cy_radius: 'number',
}

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function token(key: string | number): string {
  return '/' + String(key).replaceAll('~', '~0').replaceAll('/', '~1')
}

function error(
  rule: SpecRuleId,
  path: string,
  message: string,
): SpecDiagnostic {
  return { rule, severity: 'error', path, message }
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function matches(type: KeyType, value: unknown): boolean {
  if (typeof type !== 'string') {
    return typeof value === 'string' && type.includes(value)
  }
  switch (type) {
    case 'string':
      return typeof value === 'string'
    case 'number':
      return isNumber(value)
    case 'integer':
      return Number.isInteger(value)
    case 'boolean':
      return typeof value === 'boolean'
    case 'colour':
      return typeof value === 'string' && COLOUR.test(value)
    case 'range':
      return Array.isArray(value) && value.length === 2 && value.every(isNumber)
    default: {
      if (!Array.isArray(value)) return false
      const item = type.slice(8) as KeyType
      return value.every((entry) => matches(item, entry))
    }
  }
}

function describe(type: KeyType): string {
  if (typeof type !== 'string') return 'one of ' + type.join(', ')
  return type === 'range' ? '[number, number]' : type
}

/** One custom graphics value and where it sits. */
interface Graphic {
  readonly value: unknown
  readonly path: string
}

/** Every NODE_CUSTOMGRAPHICS_<i> value of the document. */
function graphics(doc: readonly unknown[]): Graphic[] {
  const found: Graphic[] = []
  const slots = (block: unknown, path: string): void => {
    if (!isObject(block)) return
    for (const name in block) {
      if (SLOT.test(name)) {
        found.push({ value: block[name], path: path + token(name) })
      }
    }
  }
  for (let index = 1; index < doc.length; index++) {
    const entry = doc[index]
    if (!isObject(entry)) continue
    const style = entry['visualProperties']
    if (Array.isArray(style)) {
      for (let i = 0; i < style.length; i++) {
        const element: unknown = style[i]
        if (!isObject(element)) continue
        const base = token(index) + '/visualProperties' + token(i)
        const defaults = element['default']
        if (isObject(defaults)) slots(defaults['node'], base + '/default/node')
        const mappings = element['nodeMapping']
        if (!isObject(mappings)) continue
        for (const name in mappings) {
          const mapping = mappings[name]
          if (!SLOT.test(name) || !isObject(mapping)) continue
          if (mapping['type'] !== 'DISCRETE') continue
          const definition = mapping['definition']
          const map = isObject(definition) ? definition['map'] : undefined
          if (!Array.isArray(map)) continue
          const mapAt = base + '/nodeMapping' + token(name) + '/definition/map'
          for (let k = 0; k < map.length; k++) {
            const item: unknown = map[k]
            if (isObject(item) && 'vp' in item) {
              found.push({ value: item['vp'], path: mapAt + token(k) + '/vp' })
            }
          }
        }
      }
    }
    const bypasses = entry['nodeBypasses']
    if (Array.isArray(bypasses)) {
      for (let i = 0; i < bypasses.length; i++) {
        const bypass: unknown = bypasses[i]
        if (!isObject(bypass)) continue
        slots(bypass['v'], token(index) + '/nodeBypasses' + token(i) + '/v')
      }
    }
  }
  return found
}

/** Node column names of the first attributeDeclarations element. */
function nodeColumns(doc: readonly unknown[]): ReadonlySet<string> {
  for (let index = 1; index < doc.length; index++) {
    const entry = doc[index]
    if (!isObject(entry)) continue
    const declared = entry['attributeDeclarations']
    if (!Array.isArray(declared)) continue
    const first: unknown = declared[0]
    const nodes = isObject(first) ? first['nodes'] : undefined
    return new Set(isObject(nodes) ? Object.keys(nodes) : [])
  }
  return new Set()
}

/**
 * Runs CG-1..CG-5 over a parsed document and appends their diagnostics.
 * A `cy_dataColumns` entry that names no declared node column is a CG-3
 * warning: valid, but the spec asks validators to report it.
 */
export function checkCustomGraphics(
  doc: readonly unknown[],
  out: SpecDiagnostic[],
): CustomGraphicsResult {
  const found = graphics(doc).filter((graphic) => isObject(graphic.value))
  if (found.length === 0) return 'none'
  const start = out.length
  const columns = nodeColumns(doc)
  for (const { value, path } of found) {
    checkGraphic(value as Json, path, columns, out)
  }
  const failed = out
    .slice(start)
    .some((d) => d.severity === 'error' && d.rule.startsWith('CG-'))
  return failed ? 'invalid' : 'valid'
}

function checkGraphic(
  value: Json,
  path: string,
  columns: ReadonlySet<string>,
  out: SpecDiagnostic[],
): void {
  const { name, type } = value
  const kind =
    typeof name !== 'string'
      ? undefined
      : CHARTS.has(name)
        ? 'chart'
        : GRADIENTS.has(name)
          ? 'gradient'
          : IMAGES.has(name)
            ? 'image'
            : undefined
  if (kind === undefined) {
    out.push(
      error(
        'CG-1',
        path + '/name',
        `${JSON.stringify(name)} is not a custom graphics name.`,
      ),
    )
    return
  }
  const wanted = kind === 'image' ? 'image' : 'chart'
  if (type !== wanted) {
    out.push(
      error(
        'CG-1',
        path + '/type',
        `${name as string} needs type "${wanted}", not ${JSON.stringify(type)}.`,
      ),
    )
    return
  }
  const properties = isObject(value['properties']) ? value['properties'] : {}
  const at = path + '/properties'
  if (kind === 'image') {
    checkImage(properties, at, out)
    return
  }
  checkTypes(properties, at, columns, out)
  if (kind === 'chart') checkChart(properties, at, out)
  else checkGradient(properties, at, out)
}

/** CG-2: `url` a non-empty string, `id` an integer, `tag` a string. */
function checkImage(properties: Json, at: string, out: SpecDiagnostic[]): void {
  const { url, id, tag } = properties
  if (typeof url !== 'string' || url === '') {
    out.push(error('CG-2', at + '/url', 'An image needs a non-empty url.'))
  }
  if (!Number.isInteger(id)) {
    out.push(error('CG-2', at + '/id', 'An image needs an integer id.'))
  }
  if ('tag' in properties && typeof tag !== 'string') {
    out.push(error('CG-2', at + '/tag', 'An image tag must be a string.'))
  }
}

/** CG-3 over each listed key; a warning per undeclared data column. */
function checkTypes(
  properties: Json,
  at: string,
  columns: ReadonlySet<string>,
  out: SpecDiagnostic[],
): void {
  for (const key in properties) {
    // An own-key check: `toString` or `__proto__` must not reach Object.prototype.
    if (!Object.hasOwn(KEY_TYPES, key)) continue
    const type = KEY_TYPES[key]
    if (type === undefined) continue
    if (!matches(type, properties[key])) {
      out.push(
        error('CG-3', at + token(key), `${key} is not ${describe(type)}.`),
      )
    }
  }
  const data = properties['cy_dataColumns']
  if (!Array.isArray(data)) return
  for (let i = 0; i < data.length; i++) {
    const column: unknown = data[i]
    if (typeof column === 'string' && !columns.has(column)) {
      out.push({
        rule: 'CG-3',
        severity: 'warning',
        path: at + '/cy_dataColumns' + token(i),
        message: `No node column is declared as ${column}.`,
      })
    }
  }
}

/**
 * CG-4: `cy_dataColumns` and `cy_colors` present and not empty. A present
 * value that is not a list is CG-3 only.
 */
function checkChart(properties: Json, at: string, out: SpecDiagnostic[]): void {
  for (const key of ['cy_dataColumns', 'cy_colors']) {
    const list = properties[key]
    if (!(key in properties)) {
      out.push(error('CG-4', at, `A chart needs ${key}.`))
    } else if (Array.isArray(list) && list.length === 0) {
      out.push(error('CG-4', at + token(key), `${key} is empty.`))
    }
  }
}

/**
 * CG-5: fractions and colours present, the same length, at least two stops,
 * fractions in [0, 1] and strictly ascending. A present value that is not a
 * list is CG-3 only.
 */
function checkGradient(
  properties: Json,
  at: string,
  out: SpecDiagnostic[],
): void {
  const fractionsKey = 'cy_gradientFractions'
  const coloursKey = 'cy_gradientColors'
  for (const key of [fractionsKey, coloursKey]) {
    if (!(key in properties)) {
      out.push(error('CG-5', at, `A gradient needs ${key}.`))
    }
  }
  const fractions = properties[fractionsKey]
  const colours = properties[coloursKey]
  if (Array.isArray(fractions) && Array.isArray(colours)) {
    if (fractions.length !== colours.length) {
      out.push(
        error(
          'CG-5',
          at + token(coloursKey),
          `${fractions.length} fractions but ${colours.length} colours.`,
        ),
      )
    }
  }
  for (const list of [fractions, colours]) {
    if (Array.isArray(list) && list.length < 2) {
      const key = list === fractions ? fractionsKey : coloursKey
      out.push(error('CG-5', at + token(key), 'A gradient needs two stops.'))
    }
  }
  if (!Array.isArray(fractions)) return
  let previous = -Infinity
  for (let i = 0; i < fractions.length; i++) {
    const fraction: unknown = fractions[i]
    if (!isNumber(fraction)) continue
    const fractionAt = at + token(fractionsKey) + token(i)
    if (fraction < 0 || fraction > 1) {
      out.push(
        error('CG-5', fractionAt, `Fraction ${fraction} is outside 0..1.`),
      )
    }
    if (fraction <= previous) {
      out.push(
        error('CG-5', fractionAt, `Fraction ${fraction} does not ascend.`),
      )
    }
    previous = fraction
  }
}
