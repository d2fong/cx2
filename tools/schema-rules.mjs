// Checks that every subschema of spec/core.schema.json that can fail names
// its rule (core.md section 4, "Schema rule annotations"):
//
// - A subschema's rule is the one its description cites as "(rule XX-n)".
//   Without one, it takes the rule of the subschema around it.
// - A `$defs` entry and the root take no rule from around them.
// - Each cited rule is defined in core.md.
// - No subschema is the boolean `false`: it has no description to carry a rule.
//
// Usage: node tools/schema-rules.mjs   (exit 1 on a subschema with no rule)

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const schema = JSON.parse(readFileSync(join(root, 'spec/core.schema.json'), 'utf8'))
const core = readFileSync(join(root, 'spec/core.md'), 'utf8')

const RULE = /\(rules? ([A-Z]+-[0-9]+)\)/
const defined = new Set([...core.matchAll(/^\*\*([A-Z]+-[0-9]+) —/gm)].map((m) => m[1]))

// Keywords that report an error at the subschema itself.
const FAILING = new Set([
  'type', 'enum', 'const', 'pattern', 'minLength', 'maxLength', 'minimum', 'maximum',
  'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf', 'required', 'dependentRequired',
  'propertyNames', 'minProperties', 'maxProperties', 'minItems', 'maxItems', 'contains',
  'not', 'anyOf', 'oneOf',
])

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const problems = []
let annotated = 0

function walk(node, path, inherited) {
  if (node === true) return
  if (node === false) {
    problems.push(`${path}: false has no rule; write { "description": "... (rule XX-n).", "not": {} }`)
    return
  }
  if (!isObject(node)) return
  let rule = inherited
  if (typeof node.description === 'string') {
    const match = RULE.exec(node.description)
    if (match !== null) {
      rule = match[1]
      annotated++
      if (!defined.has(rule)) problems.push(`${path}: rule ${rule} is not defined in core.md`)
    }
  }
  const failing = Object.keys(node).filter((k) => FAILING.has(k))
  if (failing.length > 0 && rule === undefined) {
    problems.push(`${path}: ${failing.join(', ')} with no rule`)
  }
  for (const [key, child] of Object.entries(node)) {
    if (key === '$defs') {
      for (const [name, def] of Object.entries(child)) walk(def, `#/$defs/${name}`, undefined)
    } else if (key === 'properties' || key === 'dependentSchemas') {
      for (const [name, sub] of Object.entries(child)) walk(sub, `${path}/${key}/${name}`, rule)
    } else if (['allOf', 'anyOf', 'oneOf', 'prefixItems'].includes(key)) {
      child.forEach((sub, i) => walk(sub, `${path}/${key}/${i}`, rule))
    } else if (['items', 'additionalProperties', 'not', 'contains', 'propertyNames'].includes(key)) {
      walk(child, `${path}/${key}`, rule)
    }
  }
}

walk(schema, '#', undefined)

if (problems.length > 0) {
  console.error(`schema-rules: ${problems.length} subschemas name no rule`)
  for (const p of problems) console.error(`  ${p}`)
  process.exit(1)
}
console.log(`schema-rules: every failing subschema names a rule (${annotated} annotations)`)
