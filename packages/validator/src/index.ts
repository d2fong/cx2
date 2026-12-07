// cx2-validator: an example validator for the CX2 spec in this repo.
// It checks core, streamable, HCX and custom graphics rules.

export {
  validateSpec,
  type ElementVisitor,
  type SpecValidateOptions,
  type SpecValidation,
} from './validate.ts'
export { readSpec, type SpecRead } from './read.ts'
export {
  SPEC_RULES,
  SPEC_RULE_BY_ID,
  type SpecDiagnostic,
  type SpecLevel,
  type SpecPage,
  type SpecRule,
  type SpecRuleId,
} from './rules.ts'
export {
  coreSchemaErrors,
  matchesCoreSchema,
  type SchemaError,
} from './schema.gen.ts'
export type { HcxResult } from './hcx.ts'
export type { CustomGraphicsResult } from './custom-graphics.ts'
