// Checks a parsed document against the HCX extension (spec/extensions/hcx.md).
// A test tool for the conformance cases. Not a reference implementation.

const SCHEMA = 'hierarchy_v0.1'
const COUNT = 'HCX::modelFileCount'
const UUID = 'HCX::interactionNetworkUUID'
const HOST = 'HCX::interactionNetworkHost'
const IS_ROOT = 'HCX::isRoot'
const MEMBER_COLUMNS = ['HCX::members', 'HCX::memberNames']
const NODE_TYPES = {
  [IS_ROOT]: ['boolean'],
  'HCX::members': ['list_of_integer', 'list_of_long'],
  'HCX::memberNames': ['list_of_string'],
  [UUID]: ['string'],
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/**
 * Returns undefined when the document does not declare HCX (HCX-1),
 * else { valid, problems } with "RULE: message" strings.
 */
export function checkHcx(doc) {
  const all = (name) =>
    doc.flatMap((entry) => (isObject(entry) && Array.isArray(entry[name]) ? entry[name] : []))
  const declarations = all('attributeDeclarations')[0] ?? {}
  const networkColumns = declarations.networkAttributes ?? {}
  const nodeColumns = declarations.nodes ?? {}
  const network = all('networkAttributes')[0] ?? {}
  if (network.ndexSchema !== SCHEMA) return undefined

  const problems = []
  const say = (rule, message) => problems.push(`${rule}: ${message}`)

  const count = network[COUNT]
  const countType = networkColumns[COUNT]?.d
  if (!['integer', 'long'].includes(countType) || !Number.isInteger(count) || count < 2) {
    say('HCX-2', `${COUNT} is ${JSON.stringify(count)}, declared ${countType}`)
  }
  if (networkColumns[UUID]?.d !== 'string' || typeof network[UUID] !== 'string') {
    say('HCX-3', `the network has no string ${UUID}`)
  }
  if (networkColumns[HOST] && networkColumns[HOST].d !== 'string') {
    say('HCX-6', `network ${HOST} is declared ${networkColumns[HOST].d}`)
  }
  for (const [name, types] of Object.entries(NODE_TYPES)) {
    if (nodeColumns[name] && !types.includes(nodeColumns[name].d)) {
      say('HCX-6', `node column ${name} is declared ${nodeColumns[name].d}`)
    }
  }
  if (!MEMBER_COLUMNS.some((name) => nodeColumns[name])) {
    say('HCX-7', 'no member column is declared')
  }

  // A node's value: by name, by alias, then the declared default.
  // A null cell is no value (NW-7), so it falls through to the default.
  const value = (node, name) => {
    const v = node.v ?? {}
    if (v[name] != null) return v[name]
    const alias = nodeColumns[name]?.a
    if (alias !== undefined && v[alias] != null) return v[alias]
    return nodeColumns[name]?.v
  }

  const targets = new Set(all('edges').map((edge) => edge.t))
  let roots = 0
  for (const node of all('nodes')) {
    const isRoot = !targets.has(node.id)
    if (isRoot) roots++
    const flag = value(node, IS_ROOT)
    if (flag !== undefined && typeof flag !== 'boolean') {
      say('HCX-5', `node ${node.id}: ${IS_ROOT} is not a boolean`)
    }
    if (flag === true && !isRoot) say('HCX-5', `node ${node.id} has ${IS_ROOT} true and is not the root`)
    if (flag === false && isRoot) say('HCX-5', `the root ${node.id} has ${IS_ROOT} false`)
    for (const name of MEMBER_COLUMNS) {
      const members = value(node, name)
      if (nodeColumns[name] && members === undefined) say('HCX-7', `node ${node.id} has no ${name}`)
      if (Array.isArray(members) && new Set(members).size !== members.length) {
        say('HCX-8', `node ${node.id} repeats a member in ${name}`)
      }
    }
  }
  if (roots !== 1) say('HCX-4', `${roots} nodes have no incoming edge`)

  return { valid: problems.length === 0, problems: [...new Set(problems)] }
}
