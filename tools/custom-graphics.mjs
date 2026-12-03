// Checks the custom graphics rules (spec/extensions/custom-graphics.md).
// A test tool, not a reference implementation.

const CHARTS = ['org.cytoscape.PieChart', 'org.cytoscape.RingChart', 'org.cytoscape.BarChart', 'org.cytoscape.BoxChart', 'org.cytoscape.HeatMapChart', 'org.cytoscape.LineChart']
const GRADIENTS = ['org.cytoscape.LinearGradient', 'org.cytoscape.RadialGradient']
const IMAGES = ['org.cytoscape.ding.customgraphics.bitmap.URLImageCustomGraphics', 'org.cytoscape.ding.customgraphics.image.SVGCustomGraphics']
const TYPE_OF = Object.fromEntries([...CHARTS.map((n) => [n, 'chart']), ...GRADIENTS.map((n) => [n, 'chart']), ...IMAGES.map((n) => [n, 'image'])])

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v)
const isInteger = (v) => Number.isInteger(v)
const isString = (v) => typeof v === 'string'
const isBoolean = (v) => typeof v === 'boolean'
const isColor = (v) => isString(v) && /^#[0-9a-fA-F]{6}$/.test(v)
const listOf = (test) => (v) => Array.isArray(v) && v.every(test)
const oneOf = (...values) => (v) => values.includes(v)

const SHARED = {
  cy_colors: listOf(isColor),
  cy_colorScheme: isString,
  cy_orientation: oneOf('HORIZONTAL', 'VERTICAL'),
  cy_rotation: oneOf('ANTICLOCKWISE', 'CLOCKWISE'),
}
const CHART = {
  ...SHARED,
  cy_dataColumns: listOf((v) => isString(v) && v !== ''),
  cy_values: listOf(isNumber),
  cy_range: (v) => listOf(isNumber)(v) && v.length === 2,
  cy_globalRange: isBoolean,
  cy_autoRange: isBoolean,
  cy_itemLabels: listOf(isString),
  cy_itemLabelsColumn: isString,
  cy_domainLabelsColumn: isString,
  cy_rangeLabelsColumn: isString,
  cy_domainLabelPosition: oneOf('STANDARD', 'DOWN_45', 'DOWN_90', 'UP_45', 'UP_90'),
  cy_itemLabelFontSize: isInteger,
  cy_axisLabelFontSize: isInteger,
  cy_showItemLabels: isBoolean,
  cy_showDomainAxis: isBoolean,
  cy_showRangeAxis: isBoolean,
  cy_showRangeZeroBaseline: isBoolean,
  cy_axisWidth: isNumber,
  cy_axisColor: isColor,
  cy_borderWidth: isNumber,
  cy_borderColor: isColor,
}
const GRADIENT = { ...SHARED, cy_gradientFractions: listOf(isNumber), cy_gradientColors: listOf(isColor) }
const KEYS = {
  'org.cytoscape.PieChart': { ...CHART, cy_startAngle: isNumber },
  'org.cytoscape.RingChart': { ...CHART, cy_startAngle: isNumber, cy_holeSize: isNumber },
  'org.cytoscape.BarChart': { ...CHART, cy_type: oneOf('GROUPED', 'STACKED', 'HEAT_STRIPS', 'UP_DOWN'), cy_separation: isNumber },
  'org.cytoscape.BoxChart': CHART,
  'org.cytoscape.HeatMapChart': CHART,
  'org.cytoscape.LineChart': { ...CHART, cy_lineWidth: isNumber },
  'org.cytoscape.LinearGradient': { ...GRADIENT, cy_angle: isNumber },
  'org.cytoscape.RadialGradient': { ...GRADIENT, cy_radius: isNumber },
}

const isSlot = (key) => /^NODE_CUSTOMGRAPHICS_[1-9]$/.test(key)

// Every custom graphics value of the document, with where it stands.
export function customGraphicsValues(doc) {
  const found = []
  for (const entry of doc.slice(1)) {
    for (const style of entry?.visualProperties ?? []) {
      for (const [key, value] of Object.entries(style?.default?.node ?? {})) {
        if (isSlot(key)) found.push({ where: `default ${key}`, value })
      }
      for (const [key, mapping] of Object.entries(style?.nodeMapping ?? {})) {
        if (!isSlot(key) || mapping?.type !== 'DISCRETE') continue
        for (const pair of mapping.definition?.map ?? []) found.push({ where: `mapping ${key}`, value: pair?.vp })
      }
    }
    for (const bypass of entry?.nodeBypasses ?? []) {
      for (const [key, value] of Object.entries(bypass?.v ?? {})) {
        if (isSlot(key)) found.push({ where: `bypass ${bypass.id} ${key}`, value })
      }
    }
  }
  return found
}

function checkValue(value) {
  const problems = []
  if (value === null || typeof value !== 'object') return problems // the core rejects it
  const { type, name, properties } = value
  const expected = TYPE_OF[name]
  if (expected === undefined) return [`CG-1: ${JSON.stringify(name)} is not a name in the table`]
  if (type !== expected) problems.push(`CG-1: ${name} has type ${JSON.stringify(type)}, not ${expected}`)
  if (properties === null || typeof properties !== 'object' || Array.isArray(properties)) return problems

  if (IMAGES.includes(name)) {
    if (!isString(properties.url) || properties.url === '') problems.push('CG-2: url is not a non-empty string')
    if (!isInteger(properties.id)) problems.push('CG-2: id is not an integer')
    if (properties.tag !== undefined && !isString(properties.tag)) problems.push('CG-2: tag is not a string')
    return problems
  }

  for (const [key, test] of Object.entries(KEYS[name])) {
    if (key in properties && !test(properties[key])) problems.push(`CG-3: ${key} has the wrong type or value`)
  }
  if (CHARTS.includes(name)) {
    for (const key of ['cy_dataColumns', 'cy_colors']) {
      const list = properties[key]
      if (list === undefined) problems.push(`CG-4: no ${key}`)
      else if (Array.isArray(list) && list.length === 0) problems.push(`CG-4: ${key} is empty`)
    }
  }
  if (GRADIENTS.includes(name)) {
    const fractions = properties.cy_gradientFractions
    const colors = properties.cy_gradientColors
    if (!Array.isArray(fractions) || !Array.isArray(colors)) {
      problems.push('CG-5: cy_gradientFractions or cy_gradientColors is missing')
    } else if (fractions.length !== colors.length || fractions.length < 2) {
      problems.push('CG-5: the two lists differ in length or hold fewer than two stops')
    } else if (fractions.some((f, i) => !isNumber(f) || f < 0 || f > 1 || (i > 0 && f <= fractions[i - 1]))) {
      problems.push('CG-5: fractions are not rising values from 0 to 1')
    }
  }
  return problems
}

// undefined when the document has no custom graphics value.
export function checkCustomGraphics(doc) {
  const values = customGraphicsValues(doc)
  if (values.length === 0) return undefined
  const problems = values.flatMap(({ where, value }) => checkValue(value).map((p) => `${p} (${where})`))
  return { valid: problems.length === 0, problems }
}
