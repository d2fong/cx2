// Checks the streamable rules (spec/streamable.md).
// A test tool, not a reference implementation.

import { checkCore } from './core.mjs'

const TABLES = ['networkAttributes', 'nodes', 'edges']
const nameOf = (entry) => (entry !== null && typeof entry === 'object' && !Array.isArray(entry) ? Object.keys(entry)[0] : undefined)
const elementsOf = (entry) => (Array.isArray(Object.values(entry ?? {})[0]) ? Object.values(entry)[0] : [])
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

// The document without its second metaData entry. The core rules apply to
// this document: a second metaData entry is the one FL-3 exception (SD-2).
export function withoutPostMetaData(doc) {
  let seen = false
  return doc.filter((entry, i) => {
    if (i === 0 || nameOf(entry) !== 'metaData') return true
    if (seen) return false
    seen = true
    return true
  })
}

export function checkStreamable(doc) {
  const problems = []
  const entries = doc.slice(1)
  const names = entries.map(nameOf)
  const last = entries.length - 1
  const fragmented = isObject(doc[0]) && doc[0].hasFragments === true

  // SD-1: status
  const statusAt = names.map((n, i) => (n === 'status' ? i : -1)).filter((i) => i >= 0)
  if (statusAt.length !== 1 || statusAt[0] !== last) {
    problems.push('SD-1: status is not the one last entry')
  } else {
    const status = elementsOf(entries[last])
    if (status.length !== 1 || !isObject(status[0]) || status[0].success !== true) {
      problems.push('SD-1: status does not hold exactly one element with success true')
    } else if ('error' in status[0] && typeof status[0].error !== 'string') {
      problems.push('SD-1: error is not a string')
    }
  }

  // SD-2: metaData position and count
  const metaAt = names.map((n, i) => (n === 'metaData' ? i : -1)).filter((i) => i >= 0)
  if (metaAt.length === 0) problems.push('SD-2: no metaData')
  if (metaAt.length > 2) problems.push('SD-2: more than two metaData entries')
  if (metaAt.length === 2 && names.slice(metaAt[1] + 1).some((n) => n !== 'status')) {
    problems.push('SD-2: an entry other than status follows the second metaData')
  }

  // SD-3 and SD-4: metaData entries
  const counts = new Map()
  for (const entry of entries) {
    const name = nameOf(entry)
    if (name !== undefined && name !== 'metaData') counts.set(name, (counts.get(name) ?? 0) + elementsOf(entry).length)
  }
  const effective = new Map()
  for (const i of metaAt) {
    const seen = new Set()
    for (const item of elementsOf(entries[i])) {
      if (!isObject(item) || typeof item.name !== 'string' || item.name === '') {
        problems.push('SD-3: a metaData element has no name')
        continue
      }
      if (seen.has(item.name)) problems.push(`SD-3: one metaData entry names ${item.name} twice`)
      seen.add(item.name)
      if ('elementCount' in item && (!Number.isInteger(item.elementCount) || item.elementCount < 0)) {
        problems.push(`SD-3: elementCount of ${item.name} is not a whole number`)
      } else {
        effective.set(item.name, item) // the post-metaData element replaces the pre-metaData one
      }
    }
  }
  for (const [name, item] of effective) {
    if ('elementCount' in item && item.elementCount !== (counts.get(name) ?? 0)) {
      problems.push(`SD-4: ${name} declares ${item.elementCount} elements and has ${counts.get(name) ?? 0}`)
    }
  }

  // SD-5: a column is declared before the first element that uses it
  const all = { networkAttributes: new Set(), nodes: new Set(), edges: new Set() }
  const keysOf = (columns) => Object.entries(isObject(columns) ? columns : {}).flatMap(([name, d]) => (isObject(d) && typeof d.a === 'string' ? [name, d.a] : [name]))
  for (const entry of entries) {
    if (nameOf(entry) !== 'attributeDeclarations') continue
    for (const element of elementsOf(entry)) for (const table of TABLES) for (const key of keysOf(element?.[table])) all[table].add(key)
  }
  const sofar = { networkAttributes: new Set(), nodes: new Set(), edges: new Set() }
  const late = new Set()
  for (const entry of entries) {
    const name = nameOf(entry)
    if (name === 'attributeDeclarations') {
      for (const element of elementsOf(entry)) for (const table of TABLES) for (const key of keysOf(element?.[table])) sofar[table].add(key)
    } else if (TABLES.includes(name)) {
      for (const element of elementsOf(entry)) {
        const values = name === 'networkAttributes' ? element : element?.v
        for (const key of Object.keys(isObject(values) ? values : {})) {
          if (all[name].has(key) && !sofar[name].has(key)) late.add(`${name}.${key}`)
        }
      }
    }
  }
  for (const key of late) problems.push(`SD-5: ${key} is used before its declaration`)

  // SD-7: every node has a position, or none has
  const nodes = entries.filter((entry) => nameOf(entry) === 'nodes').flatMap(elementsOf).filter(isObject)
  const placed = nodes.filter((node) => 'x' in node && 'y' in node).length
  if (placed > 0 && placed < nodes.length) problems.push(`SD-7: ${placed} of ${nodes.length} nodes have a position`)

  // SD-6: no fragments
  const repeated = [...new Set(names.filter((n, i) => n !== undefined && n !== 'metaData' && names.indexOf(n) !== i))]
  if (repeated.length > 0) problems.push(`SD-6: ${repeated.join(', ')} repeats`)
  if (fragmented) problems.push('SD-6: hasFragments is true')

  const core = checkCore(JSON.stringify(withoutPostMetaData(doc)))
  return { streamable: problems.length === 0 && core.valid, problems, core }
}
