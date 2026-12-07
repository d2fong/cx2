// Writes src/schema.gen.ts: a straight-line TypeScript checker of
// spec/core.schema.json. Each subschema becomes one function;
// identical subschemas share one. Nothing reads the schema at run time.
//
//   npm run schema                         write src/schema.gen.ts
//   node scripts/gen-schema.mjs --check    exit 1 when the file is stale
//
// An error carries the rule id of the nearest schema whose description names
// one as "(rule XX-n)".

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const SOURCE = '../../spec/core.schema.json'
const TARGET = 'src/schema.gen.ts'

const ANNOTATIONS = new Set([
  '$schema',
  '$id',
  '$defs',
  '$comment',
  'title',
  'description',
  'default',
])

const RULE = /\(rules? ([A-Z]+-[0-9]+)\)/

const isRecord = (value) =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isScalar = (value) => value === null || typeof value !== 'object'

/** A JSON Pointer token (RFC 6901). */
const token = (name) => name.replaceAll('~', '~0').replaceAll('/', '~1')

const str = (value) => JSON.stringify(value)

function generate(schema) {
  const functions = []
  const names = new Map()
  const refs = new Map()
  const regexes = new Map()
  const keySets = new Map()

  const regex = (source) => {
    if (!regexes.has(source)) {
      regexes.set(source, `PATTERN_${regexes.size}`)
    }
    return regexes.get(source)
  }
  const keySet = (keys) => {
    const key = str(keys)
    if (!keySets.has(key)) {
      keySets.set(key, `KEYS_${keySets.size}`)
    }
    return keySets.get(key)
  }

  function resolve(pointer) {
    if (!pointer.startsWith('#/')) {
      throw new Error(`Unsupported $ref ${pointer}`)
    }
    let target = schema
    for (const part of pointer.slice(2).split('/')) {
      target =
        isRecord(target) && Object.hasOwn(target, part)
          ? target[part]
          : undefined
    }
    if (typeof target !== 'boolean' && !isRecord(target)) {
      throw new Error(`$ref ${pointer} names no schema`)
    }
    return target
  }

  /** The function name for a `$ref`; a definition does not inherit a rule. */
  function ref(pointer) {
    if (!refs.has(pointer)) {
      const target = resolve(pointer)
      const name = `ref_${pointer.slice(2).replaceAll(/[^A-Za-z0-9_]/g, '_')}`
      refs.set(pointer, name)
      emit(name, target, ruleOf(target, undefined))
    }
    return refs.get(pointer)
  }

  function ruleOf(node, inherited) {
    if (isRecord(node) && typeof node.description === 'string') {
      const match = RULE.exec(node.description)
      if (match !== null) {
        return match[1]
      }
    }
    return inherited
  }

  /** The function name for an inline subschema under the rule `rule`. */
  function compile(node, inherited) {
    if (
      node === true ||
      (isRecord(node) && Object.keys(node).every((k) => ANNOTATIONS.has(k)))
    ) {
      return 'pass'
    }
    const rule = ruleOf(node, inherited)
    const key = str([rule ?? null, node])
    if (!names.has(key)) {
      const name = `check_${names.size}`
      names.set(key, name)
      emit(name, node, rule)
    }
    return names.get(key)
  }

  function emit(fnName, node, rule) {
    const body = []
    const ruleField = rule === undefined ? '' : `, rule: ${str(rule)}`
    const fail = (indent, keyword, message, path = 'p') =>
      `${indent}if (e === null) return false\n` +
      `${indent}e.push({ path: ${path}, keyword: ${str(keyword)}, message: ${str(message)}${ruleField} })\n` +
      `${indent}ok = false`
    // A subschema runs without collecting first; only when it fails does the
    // check build the child's path and run it again to collect its errors.
    // A valid document builds no path.
    const again = (indent, fn, value, path) =>
      `${indent}  if (e === null) return false\n` +
      `${indent}  ${fn}(${value}, ${path}, e)\n` +
      `${indent}  ok = false\n`
    const sub = (indent, fn, value, path) =>
      `${indent}if (!${fn}(${value}, '', null)) {\n` +
      again(indent, fn, value, path) +
      `${indent}}`
    const quiet = (fn) => `${fn}(v, '', null)`
    const objectGuard = () => 'isObject(v)'

    if (node === false) {
      body.push(fail('  ', 'false', 'no value is allowed'))
    } else if (node !== true) {
      const properties = isRecord(node.properties) ? node.properties : {}
      const prefix = Array.isArray(node.prefixItems) ? node.prefixItems : []
      for (const [keyword, rule_] of Object.entries(node)) {
        if (ANNOTATIONS.has(keyword)) {
          continue
        }
        switch (keyword) {
          case '$ref':
            body.push(sub('  ', ref(rule_), 'v', 'p'))
            break
          case 'type': {
            const types = Array.isArray(rule_) ? rule_ : [rule_]
            const tests = types.map((type) => {
              switch (type) {
                case 'null':
                  return 'v === null'
                case 'array':
                  return 'Array.isArray(v)'
                case 'object':
                  return objectGuard()
                case 'integer':
                  return 'Number.isInteger(v)'
                case 'number':
                  return "typeof v === 'number'"
                case 'string':
                  return "typeof v === 'string'"
                case 'boolean':
                  return "typeof v === 'boolean'"
                default:
                  throw new Error(`Unknown type ${str(type)}`)
              }
            })
            body.push(
              `  if (!(${tests.join(' || ')})) {\n${fail('    ', 'type', `not ${types.join(' or ')}`)}\n  }`,
            )
            break
          }
          case 'enum':
          case 'const': {
            const members = keyword === 'enum' ? rule_ : [rule_]
            const tests = members.map((member) => {
              if (isScalar(member)) {
                return `v === ${str(member)}`
              }
              return `same(v, ${str(str(member))})`
            })
            const message =
              keyword === 'enum'
                ? `not one of ${members.map((m) => str(m)).join(', ')}`
                : `not ${str(rule_)}`
            body.push(
              `  if (!(${tests.join(' || ')})) {\n${fail('    ', keyword, message)}\n  }`,
            )
            break
          }
          case 'pattern':
            body.push(
              `  if (typeof v === 'string' && !${regex(rule_)}.test(v)) {\n${fail('    ', keyword, `does not match ${rule_}`)}\n  }`,
            )
            break
          case 'minLength':
            body.push(
              `  if (typeof v === 'string' && codePoints(v) < ${rule_}) {\n${fail('    ', keyword, `shorter than ${rule_}`)}\n  }`,
            )
            break
          case 'minimum':
          case 'maximum':
          case 'exclusiveMinimum':
          case 'exclusiveMaximum': {
            const [op, words] = {
              minimum: ['<', 'below'],
              maximum: ['>', 'above'],
              exclusiveMinimum: ['<=', 'not above'],
              exclusiveMaximum: ['>=', 'not below'],
            }[keyword]
            body.push(
              `  if (typeof v === 'number' && v ${op} ${rule_}) {\n${fail('    ', keyword, `${words} ${rule_}`)}\n  }`,
            )
            break
          }
          case 'required': {
            const checks = rule_.map(
              (name) =>
                `    if (!Object.hasOwn(v, ${str(name)})) {\n${fail('      ', keyword, `no ${name}`)}\n    }`,
            )
            body.push(`  if (${objectGuard()}) {\n${checks.join('\n')}\n  }`)
            break
          }
          case 'dependentRequired': {
            const checks = Object.entries(rule_).map(([name, needs]) => {
              const inner = needs.map(
                (need) =>
                  `      if (!Object.hasOwn(v, ${str(need)})) {\n${fail('        ', keyword, `${name} without ${need}`)}\n      }`,
              )
              return `    if (Object.hasOwn(v, ${str(name)})) {\n${inner.join('\n')}\n    }`
            })
            body.push(`  if (${objectGuard()}) {\n${checks.join('\n')}\n  }`)
            break
          }
          case 'properties': {
            const checks = []
            for (const [name, child] of Object.entries(properties)) {
              const fn = compile(child, rule)
              if (fn === 'pass') {
                continue
              }
              checks.push(
                `    if (Object.hasOwn(v, ${str(name)})) {\n${sub('      ', fn, `v[${str(name)}]`, `p + ${str(`/${token(name)}`)}`)}\n    }`,
              )
            }
            if (checks.length > 0) {
              body.push(`  if (${objectGuard()}) {\n${checks.join('\n')}\n  }`)
            }
            break
          }
          case 'additionalProperties': {
            if (rule_ === true) {
              break
            }
            const path = 'p + pointer(k)'
            const known = Object.keys(properties)
            const test =
              known.length === 0 ? '' : `!${keySet(known)}.has(k) && `
            let inner
            if (rule_ === false) {
              inner =
                known.length === 0
                  ? fail('      ', keyword, 'not allowed', path)
                  : `      if (!${keySet(known)}.has(k)) {\n${fail('        ', keyword, 'not allowed', path)}\n      }`
            } else {
              const fn = compile(rule_, rule)
              if (fn === 'pass') {
                break
              }
              inner = `      if (${test}!${fn}(v[k], '', null)) {\n${again('      ', fn, 'v[k]', path)}      }`
            }
            body.push(
              `  if (${objectGuard()}) {\n    for (const k of Object.keys(v)) {\n${inner}\n    }\n  }`,
            )
            break
          }
          case 'propertyNames': {
            const fn = compile(rule_, rule)
            if (fn === 'pass') {
              break
            }
            body.push(
              `  if (${objectGuard()}) {\n    for (const k of Object.keys(v)) {\n${sub('      ', fn, 'k', 'p + pointer(k)')}\n    }\n  }`,
            )
            break
          }
          case 'minProperties':
          case 'maxProperties': {
            const op = keyword === 'minProperties' ? '<' : '>'
            body.push(
              `  if (${objectGuard()} && Object.keys(v).length ${op} ${rule_}) {\n${fail('    ', keyword, `${keyword === 'minProperties' ? 'fewer' : 'more'} than ${rule_} properties`)}\n  }`,
            )
            break
          }
          case 'prefixItems': {
            const checks = []
            prefix.forEach((child, index) => {
              const fn = compile(child, rule)
              if (fn !== 'pass') {
                checks.push(
                  `    if (v.length > ${index}) {\n${sub('      ', fn, `v[${index}]`, `p + '/${index}'`)}\n    }`,
                )
              }
            })
            if (checks.length > 0) {
              body.push(`  if (Array.isArray(v)) {\n${checks.join('\n')}\n  }`)
            }
            break
          }
          case 'items': {
            const fn = compile(rule_, rule)
            if (fn === 'pass') {
              break
            }
            body.push(
              `  if (Array.isArray(v)) {\n    for (let i = ${prefix.length}; i < v.length; i++) {\n${sub('      ', fn, 'v[i]', "p + '/' + i")}\n    }\n  }`,
            )
            break
          }
          case 'minItems':
          case 'maxItems': {
            const op = keyword === 'minItems' ? '<' : '>'
            body.push(
              `  if (Array.isArray(v) && v.length ${op} ${rule_}) {\n${fail('    ', keyword, `${keyword === 'minItems' ? 'fewer' : 'more'} than ${rule_} items`)}\n  }`,
            )
            break
          }
          case 'contains': {
            const fn = compile(rule_, rule)
            body.push(
              `  if (Array.isArray(v) && !v.some((item) => ${fn}(item, '', null))) {\n${fail('    ', keyword, 'no item matches')}\n  }`,
            )
            break
          }
          case 'not':
            body.push(
              `  if (${quiet(compile(rule_, rule))}) {\n${fail('    ', keyword, 'matches a forbidden schema')}\n  }`,
            )
            break
          case 'allOf':
            for (const child of rule_) {
              const fn = compile(child, rule)
              if (fn !== 'pass') {
                body.push(sub('  ', fn, 'v', 'p'))
              }
            }
            break
          case 'anyOf': {
            const fns = rule_.map((child) => compile(child, rule))
            const tests = fns.map(quiet)
            body.push(
              `  if (!(${tests.join(' || ')})) {\n` +
                `    if (e !== null) closest(e, [${fns.join(', ')}], v, p)\n` +
                `${fail('    ', keyword, 'matches no alternative')}\n  }`,
            )
            break
          }
          case 'oneOf': {
            const fns = rule_.map((child) => compile(child, rule))
            const tests = fns.map((fn) => `(${quiet(fn)} ? 1 : 0)`)
            body.push(
              `  {\n    const matched = ${tests.join(' + ')}\n` +
                `    if (matched !== 1) {\n` +
                `      if (e !== null && matched === 0) closest(e, [${fns.join(', ')}], v, p)\n` +
                `${fail('      ', keyword, 'matches no alternative or more than one')}\n    }\n  }`,
            )
            break
          }
          default:
            throw new Error(`Unsupported JSON Schema keyword ${keyword}`)
        }
      }
    }
    if (body.length === 0) {
      functions.push(`const ${fnName}: Check = () => true`)
      return
    }
    functions.push(
      `function ${fnName}(v: unknown, p: string, e: SchemaError[] | null): boolean {\n  let ok = true\n${body.join('\n')}\n  return ok\n}`,
    )
  }

  const rootName = compile(schema, undefined)
  const code = functions.join('\n\n')
  // A helper is emitted only when called or listed, so lint sees no unused one.
  const calls = (helper) => new RegExp(`\\b${helper}[(,\\]]`).test(code)

  const helpers = []
  if (calls('pass')) {
    helpers.push('const pass: Check = () => true')
  }
  if (calls('closest')) {
    helpers.push(
      '/** Path depth: the number of tokens. */\n' +
        'function depth(path: string): number {\n' +
        "  return path.split('/').length - 1\n}\n\n" +
        '/**\n' +
        ' * Adds the errors of the alternative the value most likely meant: the one\n' +
        ' * whose shallowest error is deepest, then the one with fewest errors, then\n' +
        ' * the first. A branch that fails on its own `type` loses to one that\n' +
        ' * fails inside the value.\n' +
        ' */\n' +
        'function closest(\n  e: SchemaError[],\n  checks: readonly Check[],\n  v: unknown,\n  p: string,\n): void {\n' +
        '  let best: SchemaError[] = []\n' +
        '  let bestDepth = -1\n' +
        '  for (const check of checks) {\n' +
        '    const found: SchemaError[] = []\n' +
        '    check(v, p, found)\n' +
        '    const shallowest = Math.min(...found.map((error) => depth(error.path)))\n' +
        '    if (\n' +
        '      shallowest > bestDepth ||\n' +
        '      (shallowest === bestDepth && found.length < best.length)\n' +
        '    ) {\n' +
        '      best = found\n' +
        '      bestDepth = shallowest\n' +
        '    }\n' +
        '  }\n' +
        '  e.push(...best)\n}',
    )
  }
  if (calls('isObject')) {
    helpers.push(
      'function isObject(v: unknown): v is Record<string, unknown> {\n' +
        "  return typeof v === 'object' && v !== null && !Array.isArray(v)\n}",
    )
  }
  if (calls('same')) {
    helpers.push(
      '/** Equality of JSON values, as their serialisations. */\n' +
        'function same(v: unknown, json: string): boolean {\n  return JSON.stringify(v) === json\n}',
    )
  }
  if (calls('codePoints')) {
    helpers.push(
      '/** String length in code points, as JSON Schema counts it. */\n' +
        'function codePoints(v: string): number {\n  return [...v].length\n}',
    )
  }
  if (calls('pointer')) {
    helpers.push(
      '/** A JSON Pointer token (RFC 6901), with its leading slash. */\n' +
        "function pointer(name: string): string {\n  return '/' + name.replaceAll('~', '~0').replaceAll('/', '~1')\n}",
    )
  }

  const constants = [
    ...[...regexes].map(
      ([source, name]) => `const ${name} = new RegExp(${str(source)})`,
    ),
    ...[...keySets].map(
      ([keys, name]) => `const ${name}: ReadonlySet<string> = new Set(${keys})`,
    ),
  ]

  return `// Generated by scripts/gen-schema.mjs from spec/core.schema.json.
// Do not edit: run \`npm run schema\`. \`npm test\` fails when it is stale.
// Each error carries the rule its subschema names: spec/core.md section 4,
// "Schema rule annotations".

import type { SpecRuleId } from './rules.ts'

/** One place where the value breaks core.schema.json. */
export interface SchemaError {
  /** JSON Pointer (RFC 6901) of the instance; '' is the whole document. */
  readonly path: string
  /** The JSON Schema keyword that failed. */
  readonly keyword: string
  readonly message: string
  /** The rule of the nearest schema whose description names one. */
  readonly rule?: SpecRuleId
}

${
  calls('pass') || calls('closest') || code.includes(': Check')
    ? `/** A subschema: errors go to \`e\`; with \`e\` null it stops at the first. */
type Check = (v: unknown, p: string, e: SchemaError[] | null) => boolean

`
    : ''
}${helpers.join('\n\n')}

${constants.join('\n')}

${code}

/** Every place where \`value\` breaks core.schema.json; empty when it matches. */
export function coreSchemaErrors(value: unknown): SchemaError[] {
  const errors: SchemaError[] = []
  ${rootName}(value, '', errors)
  return errors
}

/** Whether \`value\` matches core.schema.json. Stops at the first error. */
export function matchesCoreSchema(value: unknown): boolean {
  return ${rootName}(value, '', null)
}
`
}

const schema = JSON.parse(readFileSync(join(root, SOURCE), 'utf8'))
const text = generate(schema)
const target = join(root, TARGET)

if (process.argv.includes('--check')) {
  let current = ''
  try {
    current = readFileSync(target, 'utf8')
  } catch {
    // Missing counts as stale.
  }
  if (current !== text) {
    process.stdout.write(`${TARGET} is stale: run npm run schema\n`)
    process.exit(1)
  }
} else {
  writeFileSync(target, text)
  process.stdout.write(`${TARGET} written\n`)
}
