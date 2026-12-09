// The import model of spec/core.md section 6, as plain JSON. Not normative:
// core.md lets an importer store the model in any form. This is one form.

export type Json = null | boolean | number | string | Json[] | JsonObject
export interface JsonObject {
  [key: string]: Json
}

/** One declared column. `v` is the column default (node and edge only). */
export interface Column {
  readonly d: string
  readonly v?: Json
}

export interface Columns {
  readonly nodes: Record<string, Column>
  readonly edges: Record<string, Column>
  /** Network columns hold no default: core.md keeps only name and type. */
  readonly networkAttributes: Record<string, Column>
}

/**
 * One node. `cells` holds the stored values: full column names, no `null`
 * cells. A column default stays on the column (EX-4); `cellValue` resolves.
 */
export interface ImportNode {
  readonly id: number
  readonly x?: number
  readonly y?: number
  readonly z?: number
  readonly cells: JsonObject
}

export interface ImportEdge {
  readonly id: number
  readonly s: number
  readonly t: number
  readonly cells: JsonObject
}

/** One bypass element: the target element id and its visual values. */
export interface Bypass {
  readonly id: number
  readonly v: JsonObject
}

export interface Mapping {
  readonly type: string
  readonly definition: JsonObject
}

export interface Style {
  /** The `visualProperties` `default` object: `network`, `node`, `edge`. */
  readonly default: JsonObject
  readonly nodeMapping: Record<string, Mapping>
  readonly edgeMapping: Record<string, Mapping>
  /** In document order. */
  readonly nodeBypasses: Bypass[]
  readonly edgeBypasses: Bypass[]
  /**
   * The `visualEditorProperties` `properties` object, with each absent ST-12
   * switch set to its default (EX-4). View settings are kept.
   */
  readonly properties: JsonObject
}

/** One unknown aspect: its elements in document order. */
export interface UnknownAspect {
  readonly name: string
  readonly elements: JsonObject[]
}

export interface ImportModel {
  /** The descriptor's `CXVersion`. */
  readonly version: string
  readonly columns: Columns
  /** `attributeDeclarations` keys other than the three tables (FL-6). */
  readonly otherDeclarations: JsonObject
  /** In document order (EX-3 SHOULD). */
  readonly nodes: ImportNode[]
  readonly edges: ImportEdge[]
  /** The network row: full column names, no `null` cells. */
  readonly network: JsonObject
  readonly style: Style
  /** In document order (UA-1). */
  readonly unknown: UnknownAspect[]
}
