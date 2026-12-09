// cx2-importer: an example importer and exporter for the CX2 spec in this
// repo. It reads a document into the import model of spec/core.md section 6
// and writes the model back.

export {
  CORE_ASPECTS,
  EDITOR_SWITCHES,
  cellValue,
  importCx2,
  readModel,
  type ImportResult,
} from './import.ts'
export { exportCx2, exportDocument } from './export.ts'
export type * from './model.ts'
