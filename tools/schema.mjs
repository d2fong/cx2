// A JSON Schema 2020-12 evaluator with no dependencies, for the keywords
// spec/core.schema.json uses. run.mjs runs every case under it beside ajv,
// so the schema is checked by a second, independent implementation.
// A test tool. It throws on a keyword outside its list instead of ignoring it.
//
// Usage: import { compileSchema } from './schema.mjs'
//        const errors = compileSchema(schema)(value)  // [] when value matches

const ANNOTATIONS = new Set(['$schema', '$id', '$defs', '$comment', 'title', 'description', 'default', 'examples'])
const APPLIED = new Set([
  '$ref', 'type', 'enum', 'const', 'pattern', 'minLength', 'maxLength',
  'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf',
  'required', 'dependentRequired', 'properties', 'additionalProperties',
  'propertyNames', 'minProperties', 'maxProperties', 'prefixItems', 'items',
  'minItems', 'maxItems', 'contains', 'not', 'allOf', 'anyOf', 'oneOf',
])

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/** The JSON type of a value: 'integer' only via typeOk. */
function jsonType(v) {
  if (v === null) return 'null'
  if (Array.isArray(v)) return 'array'
  return typeof v === 'object' ? 'object' : typeof v
}

function typeOk(type, v) {
  if (type === 'integer') return typeof v === 'number' && Number.isInteger(v)
  return jsonType(v) === type
}

/** JSON equality: object key order is not significant (2020-12 section 4.2.2). */
function equal(a, b) {
  if (a === b) return true
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => equal(x, b[i]))
  if (!isObject(a) || !isObject(b)) return false
  const ka = Object.keys(a)
  return ka.length === Object.keys(b).length && ka.every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]))
}

/** Length in code points (2020-12 validation section 6.3.1). */
const codePoints = (s) => [...s].length

/** Compiles a schema. Returns value => array of "path: keyword" strings. */
export function compileSchema(root) {
  const patterns = new Map()
  // ECMA-262 with the u flag: `$` matches only at the end of the string.
  const regex = (source) => {
    if (!patterns.has(source)) patterns.set(source, new RegExp(source, 'u'))
    return patterns.get(source)
  }
  const resolve = (ref) => {
    if (!ref.startsWith('#')) throw new Error(`schema.mjs: only local $ref is supported, got ${ref}`)
    let node = root
    for (const raw of ref.slice(1).split('/').slice(1)) {
      const key = decodeURIComponent(raw).replaceAll('~1', '/').replaceAll('~0', '~')
      node = node?.[key]
    }
    if (node === undefined) throw new Error(`schema.mjs: $ref ${ref} resolves to nothing`)
    return node
  }

  /** Errors of value against schema, at path. */
  function check(schema, value, path, out) {
    if (schema === true) return
    if (schema === false) {
      out.push(`${path || '/'}: false`)
      return
    }
    for (const key of Object.keys(schema)) {
      if (!ANNOTATIONS.has(key) && !APPLIED.has(key)) throw new Error(`schema.mjs: unsupported keyword ${key}`)
    }
    const fail = (keyword) => out.push(`${path || '/'}: ${keyword}`)
    const passes = (sub, v) => {
      const errors = []
      check(sub, v, path, errors)
      return errors.length === 0
    }
    if (schema.$ref !== undefined) check(resolve(schema.$ref), value, path, out)
    if (schema.type !== undefined) {
      const types = Array.isArray(schema.type) ? schema.type : [schema.type]
      if (!types.some((t) => typeOk(t, value))) fail('type')
    }
    if (schema.enum !== undefined && !schema.enum.some((e) => equal(e, value))) fail('enum')
    if (Object.hasOwn(schema, 'const') && !equal(schema.const, value)) fail('const')
    if (schema.allOf) for (const sub of schema.allOf) check(sub, value, path, out)
    if (schema.anyOf && !schema.anyOf.some((sub) => passes(sub, value))) fail('anyOf')
    if (schema.oneOf && schema.oneOf.filter((sub) => passes(sub, value)).length !== 1) fail('oneOf')
    if (schema.not !== undefined && passes(schema.not, value)) fail('not')

    if (typeof value === 'string') {
      if (schema.pattern !== undefined && !regex(schema.pattern).test(value)) fail('pattern')
      if (schema.minLength !== undefined && codePoints(value) < schema.minLength) fail('minLength')
      if (schema.maxLength !== undefined && codePoints(value) > schema.maxLength) fail('maxLength')
    }
    if (typeof value === 'number') {
      if (schema.minimum !== undefined && value < schema.minimum) fail('minimum')
      if (schema.maximum !== undefined && value > schema.maximum) fail('maximum')
      if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) fail('exclusiveMinimum')
      if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum) fail('exclusiveMaximum')
      if (schema.multipleOf !== undefined && !Number.isInteger(value / schema.multipleOf)) fail('multipleOf')
    }
    if (Array.isArray(value)) {
      const prefix = schema.prefixItems ?? []
      prefix.forEach((sub, i) => {
        if (i < value.length) check(sub, value[i], `${path}/${i}`, out)
      })
      if (schema.items !== undefined) {
        for (let i = prefix.length; i < value.length; i++) check(schema.items, value[i], `${path}/${i}`, out)
      }
      if (schema.contains !== undefined && !value.some((v) => passes(schema.contains, v))) fail('contains')
      if (schema.minItems !== undefined && value.length < schema.minItems) fail('minItems')
      if (schema.maxItems !== undefined && value.length > schema.maxItems) fail('maxItems')
    }
    if (isObject(value)) {
      const keys = Object.keys(value)
      const props = schema.properties ?? {}
      for (const name of schema.required ?? []) if (!Object.hasOwn(value, name)) fail(`required ${name}`)
      for (const [name, needs] of Object.entries(schema.dependentRequired ?? {})) {
        if (Object.hasOwn(value, name)) for (const n of needs) if (!Object.hasOwn(value, n)) fail(`dependentRequired ${n}`)
      }
      for (const key of keys) {
        const at = `${path}/${key.replaceAll('~', '~0').replaceAll('/', '~1')}`
        if (Object.hasOwn(props, key)) check(props[key], value[key], at, out)
        else if (schema.additionalProperties !== undefined) check(schema.additionalProperties, value[key], at, out)
        if (schema.propertyNames !== undefined && !passes(schema.propertyNames, key)) fail(`propertyNames ${key}`)
      }
      if (schema.minProperties !== undefined && keys.length < schema.minProperties) fail('minProperties')
      if (schema.maxProperties !== undefined && keys.length > schema.maxProperties) fail('maxProperties')
    }
  }

  return (value) => {
    const out = []
    check(root, value, '', out)
    return out
  }
}
