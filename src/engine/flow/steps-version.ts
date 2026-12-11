import { CANVAS_SCHEMA_VERSION, COLUMN_LIST_SCHEMA_VERSION, NEW_STEP_TYPES, PRINT_SCHEMA_VERSION, SHEETS_SCHEMA_VERSION, STEPS_SCHEMA_VERSION } from './types';
import type { FlowDefinition } from './types';

/**
 * The definition as schemaVersion 4 when it holds a step of Phase 8. A definition without one is returned as it is, so that
 * opening a flow never rewrites it and a version is never lowered (a Sort that was deleted again leaves version 4).
 */
export function withStepsVersion(definition: FlowDefinition): FlowDefinition {
  // Version 4 and the versions after it already allow the steps: a version is never lowered.
  if (definition.schemaVersion >= STEPS_SCHEMA_VERSION) return definition;
  if (!definition.nodes.some((n) => (NEW_STEP_TYPES as readonly string[]).includes(n.type))) return definition;
  return { ...definition, schemaVersion: STEPS_SCHEMA_VERSION };
}

/**
 * The definition as schemaVersion 5 when an Output step has a print layout. A definition without one is returned as it is, so that
 * opening a flow never rewrites it, and a version is never lowered (the layout may be turned off again and the version stays 5).
 */
export function withPrintVersion(definition: FlowDefinition): FlowDefinition {
  if (definition.schemaVersion >= PRINT_SCHEMA_VERSION) return definition;
  if (!definition.nodes.some((n) => n.type === 'output' && n.settings.print !== undefined)) return definition;
  return { ...definition, schemaVersion: PRINT_SCHEMA_VERSION };
}

/**
 * The definition as schemaVersion 6 when an Output step holds `sheets`. A definition without one is returned as it is, so that opening a flow
 * never rewrites it, and a version is never lowered (the sheets may be removed again and the version stays 6).
 */
export function withSheetsVersion(definition: FlowDefinition): FlowDefinition {
  if (definition.schemaVersion >= SHEETS_SCHEMA_VERSION) return definition;
  if (!definition.nodes.some((n) => n.type === 'output' && n.settings.sheets !== undefined)) return definition;
  return { ...definition, schemaVersion: SHEETS_SCHEMA_VERSION };
}

/** True for a step that only a version 7 definition may hold: a List columns step, or an Input step that leaves columns out with `exclude`. */
export function needsColumnListVersion(node: { type: string; settings: Record<string, unknown> }): boolean {
  return node.type === 'column_list' || (node.type === 'input_file' && node.settings.exclude !== undefined);
}

/**
 * The definition as schemaVersion 7 when it holds a List columns step or an Input step with `exclude`. A definition without one is returned as it is,
 * so that opening a flow never rewrites it, and a version is never lowered (the step may be deleted again and the version stays 7).
 */
export function withColumnListVersion(definition: FlowDefinition): FlowDefinition {
  if (definition.schemaVersion >= COLUMN_LIST_SCHEMA_VERSION) return definition;
  if (!definition.nodes.some(needsColumnListVersion)) return definition;
  return { ...definition, schemaVersion: COLUMN_LIST_SCHEMA_VERSION };
}

/** True for an Output step with a print layout that holds a canvas, on the step or on one of its sheets. */
export function hasCanvas(node: { type: string; settings: Record<string, unknown> }): boolean {
  if (node.type !== 'output') return false;
  const has = (print: unknown): boolean => typeof print === 'object' && print !== null && (print as Record<string, unknown>).canvas !== undefined;
  const sheets = node.settings.sheets;
  return has(node.settings.print) || (Array.isArray(sheets) && sheets.some((card) => typeof card === 'object' && card !== null && has((card as Record<string, unknown>).print)));
}

/**
 * The definition as schemaVersion 8 when an Output sheet holds `print.canvas`. A definition without one is returned as it is, so that opening a flow
 * never rewrites it, and a version is never lowered (the canvas may be reset again and the version stays 8).
 */
export function withCanvasVersion(definition: FlowDefinition): FlowDefinition {
  if (definition.schemaVersion >= CANVAS_SCHEMA_VERSION) return definition;
  if (!definition.nodes.some(hasCanvas)) return definition;
  return { ...definition, schemaVersion: CANVAS_SCHEMA_VERSION };
}
