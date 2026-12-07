// Checks a document against the core: the schema, then the rules the schema
// cannot state (core.md, "What the schema does not check").
// A test tool for the conformance cases. Not a reference implementation.
// A repeated key inside one JSON object (FL-6) is found by a scan of the text:
// JSON.parse hides it.

import { readFileSync } from 'node:fs'
import Ajv from 'ajv/dist/2020.js'

const schemaUrl = new URL('../spec/core.schema.json', import.meta.url)
export const coreSchema = JSON.parse(readFileSync(schemaUrl, 'utf8'))
const validateSchema = new Ajv({ allErrors: true, strict: false }).compile(coreSchema)

/** core.schema.json under ajv. Returns the errors; [] when the value matches. */
export function ajvSchemaErrors(doc) {
  if (validateSchema(doc)) return []
  const errors = validateSchema.errors
    .filter((e) => !['oneOf', 'anyOf', 'allOf'].includes(e.keyword))
    .map((e) => `${e.instancePath || '/'} ${e.message}`)
  return errors.length > 0 ? errors : ['does not match']
}

const I32_MAX = 2147483647
const I32_MIN = -2147483648
const isInt = (v) => typeof v === 'number' && Number.isInteger(v)
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/** Whether a value fits a declared type (NW-6). */
function fits(type, v) {
  if (type.startsWith('list_of_')) {
    return Array.isArray(v) && v.every((x) => fits(type.slice(8), x))
  }
  switch (type) {
    case 'string':
      return typeof v === 'string'
    case 'boolean':
      return typeof v === 'boolean'
    case 'double':
      return typeof v === 'number' && Number.isFinite(v)
    case 'integer':
      return isInt(v) && v >= I32_MIN && v <= I32_MAX
    case 'long':
      return isInt(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER
    default:
      return false
  }
}

/** Every element of each aspect, by aspect name. Reports FL-3. */
function aspects(doc, say) {
  const seen = new Set()
  const out = {}
  for (const entry of doc.slice(1)) {
    if (!isObject(entry)) continue
    for (const [name, value] of Object.entries(entry)) {
      if (seen.has(name)) say('FL-3', `aspect ${name} appears twice`)
      seen.add(name)
      if (Array.isArray(value)) out[name] = (out[name] ?? []).concat(value)
    }
  }
  return out
}

/** Key (column name or alias) to column, for one declaration section. Reports NW-9. */
function columns(section, sectionName, say) {
  const keys = new Map()
  if (!isObject(section)) return keys
  const declared = Object.entries(section).filter(([, c]) => isObject(c))
  for (const [name, c] of declared) keys.set(name, { name, type: c.d, alias: typeof c.a === 'string' ? c.a : undefined })
  for (const [name, c] of declared) {
    if (typeof c.a !== 'string') continue
    const prev = keys.get(c.a)
    if (prev && prev.name !== name) {
      say('NW-9', `${sectionName}: alias "${c.a}" of ${name} also names ${prev.name}`)
    } else {
      keys.set(c.a, { name, type: c.d, alias: c.a })
    }
  }
  return keys
}

/** Checks one `v` object or network attribute object: NW-4, NW-6, NW-7, NW-10. */
function checkValues(keys, values, where, say) {
  if (!isObject(values)) return
  const given = new Set()
  for (const [key, value] of Object.entries(values)) {
    const column = keys.get(key)
    if (!column) {
      say('NW-4', `${where}: "${key}" is not declared`)
      continue
    }
    if (given.has(column.name)) say('NW-10', `${where}: column ${column.name} given twice`)
    if (column.alias !== undefined && key !== column.alias) say('NW-10', `${where}: ${key} has the alias ${column.alias} and is given by name`)
    given.add(column.name)
    if (value === null) continue // NW-7: a null cell states no value
    if (typeof column.type === 'string' && !fits(column.type, value)) {
      say('NW-6', `${where}: ${key} is not ${column.type}`)
    }
  }
}

/** Checks the ranges of one continuous mapping (ST-8). */
function checkRanges(prop, map, say) {
  if (map.length < 2) {
    say('ST-8', `${prop}: fewer than two ranges`)
    return
  }
  map.forEach((range, i) => {
    if (!isObject(range)) return
    const hasMin = typeof range.min === 'number'
    const hasMax = typeof range.max === 'number'
    const last = map.length - 1
    if (i === 0 && (hasMin || !hasMax)) say('ST-8', `${prop}: first range needs max and no min`)
    if (i === last && (hasMax || !hasMin)) say('ST-8', `${prop}: last range needs min and no max`)
    if (i > 0 && i < last && !(hasMin && hasMax)) say('ST-8', `${prop}: range ${i} needs min and max`)
    if (hasMin && hasMax && range.min > range.max) say('ST-8', `${prop}: range ${i} has min above max`)
    const next = map[i + 1]
    if (!isObject(next) || !hasMax || typeof next.min !== 'number') return
    if (range.max > next.min) {
      say('ST-8', `${prop}: ranges ${i} and ${i + 1} overlap`)
    } else if (range.max < next.min) {
      say('ST-8', `${prop}: gap between ranges ${i} and ${i + 1}`)
    } else if (range.includeMax !== true && next.includeMin !== true) {
      say('ST-8', `${prop}: bound ${range.max} is included by neither range`)
    } else if (
      range.includeMax === true &&
      next.includeMin === true &&
      JSON.stringify(range.maxVPValue) !== JSON.stringify(next.minVPValue)
    ) {
      say('ST-8', `${prop}: bound ${range.max} is included twice with different values`)
    }
  })
}

/** The rules the schema cannot state. Returns "RULE: message" strings. */
function checkRules(doc) {
  const out = []
  const say = (rule, message) => out.push(`${rule}: ${message}`)
  const asp = aspects(doc, say)
  const declarations = (asp.attributeDeclarations ?? [])[0]
  const keys = {}
  for (const section of ['nodes', 'edges', 'networkAttributes']) {
    keys[section] = columns(isObject(declarations) ? declarations[section] : undefined, section, say)
  }
  const ids = { nodes: new Set(), edges: new Set() }
  for (const section of ['nodes', 'edges']) {
    for (const element of asp[section] ?? []) {
      if (!isObject(element)) continue
      if (ids[section].has(element.id)) {
        say(section === 'nodes' ? 'NW-1' : 'NW-2', `${section} id ${element.id} appears twice`)
      }
      ids[section].add(element.id)
      checkValues(keys[section], element.v, `${section} ${element.id}`, say)
    }
  }
  for (const edge of asp.edges ?? []) {
    if (!isObject(edge)) continue
    for (const end of ['s', 't']) {
      if (isInt(edge[end]) && !ids.nodes.has(edge[end])) {
        say('NW-3', `edge ${edge.id}: ${end} ${edge[end]} is no node`)
      }
    }
  }
  for (const attributes of asp.networkAttributes ?? []) {
    checkValues(keys.networkAttributes, attributes, 'networkAttributes', say)
  }
  for (const [aspect, section] of [['nodeBypasses', 'nodes'], ['edgeBypasses', 'edges']]) {
    for (const bypass of asp[aspect] ?? []) {
      if (isObject(bypass) && isInt(bypass.id) && !ids[section].has(bypass.id)) {
        say('ST-10', `${aspect}: id ${bypass.id} names no element`)
      }
    }
  }
  for (const style of asp.visualProperties ?? []) {
    if (!isObject(style)) continue
    for (const group of ['nodeMapping', 'edgeMapping']) {
      for (const [prop, mapping] of Object.entries(isObject(style[group]) ? style[group] : {})) {
        const map = mapping?.definition?.map
        if (!Array.isArray(map)) continue
        if (mapping.type === 'DISCRETE') {
          const seen = new Set()
          for (const entry of map) {
            if (!isObject(entry)) continue
            const key = JSON.stringify(entry.v)
            if (seen.has(key)) say('ST-7', `${prop}: key ${key} appears twice`)
            seen.add(key)
          }
        }
        if (mapping.type === 'CONTINUOUS') checkRanges(prop, map, say)
      }
    }
  }
  return out
}

/**
 * FL-8 and FL-10 on a parsed value: whether a string or key holds a lone
 * surrogate (only a \u escape can put one there), and the nesting depth,
 * with the root array at depth 1.
 */
function jsonProblems(value) {
  let lone = false
  const walk = (v, depth) => {
    if (typeof v === 'string') {
      if (!v.isWellFormed()) lone = true
      return 0
    }
    if (v === null || typeof v !== 'object') return 0
    let max = depth
    for (const [key, item] of Array.isArray(v) ? v.entries() : Object.entries(v)) {
      if (typeof key === 'string' && !key.isWellFormed()) lone = true
      max = Math.max(max, walk(item, depth + 1))
    }
    return max
  }
  const depth = walk(value, 1)
  return { lone, depth }
}

/**
 * FL-6 repeated keys, from text JSON.parse accepted. Keys compare after
 * escapes are decoded. Returns each repeated key once per repeat.
 */
function repeatedKeys(text) {
  const out = []
  const stack = [] // a Set of keys for an open object, null for an open array
  let expectKey = false
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (ch === '"') {
      let j = i + 1
      while (text[j] !== '"') j += text[j] === '\\' ? 2 : 1
      if (expectKey) {
        const key = JSON.parse(text.slice(i, j + 1))
        const keys = stack[stack.length - 1]
        if (keys.has(key)) out.push(key)
        keys.add(key)
        expectKey = false
      }
      i = j + 1
      continue
    }
    if (ch === '{') {
      stack.push(new Set())
      expectKey = true
    } else if (ch === '[') {
      stack.push(null)
    } else if (ch === '}' || ch === ']') {
      stack.pop()
      expectKey = false
    } else if (ch === ',') {
      expectKey = stack[stack.length - 1] !== null
    }
    i++
  }
  return out
}

/**
 * Checks CX2 text against the core.
 * Returns { valid, doc, problems }. doc is undefined when the text is not JSON.
 */
// input: the file's bytes, or text that is already decoded.
// schemaCheck: value => schema errors; ajv by default, tools/schema.mjs in run.mjs.
// schema in the result is true when the value matches core.schema.json.
export function checkCore(input, schemaCheck = ajvSchemaErrors) {
  let text = input
  let bom = false
  if (typeof input !== 'string') {
    bom = input[0] === 0xef && input[1] === 0xbb && input[2] === 0xbf
    try {
      text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(input)
    } catch {
      return { valid: false, doc: undefined, problems: ['FL-8: not UTF-8'] }
    }
    if (bom) text = text.slice(1)
  }
  let doc
  try {
    doc = JSON.parse(text)
  } catch {
    return { valid: false, doc: undefined, problems: ['FL-1: not JSON'] }
  }
  const problems = bom ? ['FL-8: starts with a byte order mark'] : []
  const json = jsonProblems(doc)
  if (json.lone) problems.push('FL-8: a \\u escape yields a lone surrogate')
  if (json.depth > 64) problems.push(`FL-10: nests ${json.depth} deep, past 64`)
  for (const key of repeatedKeys(text)) problems.push(`FL-6: an object repeats the key ${JSON.stringify(key)}`)
  const schemaErrors = schemaCheck(doc)
  for (const e of schemaErrors) problems.push(`schema: ${e}`)
  if (Array.isArray(doc)) problems.push(...checkRules(doc))
  return { valid: problems.length === 0, schema: schemaErrors.length === 0, doc, problems: [...new Set(problems)] }
}
