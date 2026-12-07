import { MAX_TEXT_BYTES, TOO_LARGE_MESSAGE, readFlowText } from '../../engine/flow-io/read';
import type { FlowReadError, FlowReadWarning, ReadContext } from '../../engine/flow-io/read';
import { NODE_TYPES } from '../../engine/flow/types';
import type { FlowDefinition, NodeType } from '../../engine/flow/types';
import type { DataStore } from '../../store/types';

/** The most that a flow name may hold (SPEC 20.4 point 2), counted in characters. */
export const MAX_FLOW_NAME = 100;
/** The errors that the dialog lists before it says "and N more". */
export const IMPORT_ERROR_LIMIT = 20;

/** The name that a file suggests: the file name without `.flow.json` or `.json`, cut to the limit. The person edits it. */
export function nameFromFile(fileName: string): string {
  const bare = fileName.replace(/\.flow\.json$/i, '').replace(/\.json$/i, '').trim();
  return Array.from(bare).slice(0, MAX_FLOW_NAME).join('');
}

/** The rules of the field "Flow name": a name is needed (as in Create flow), and at most 100 characters. */
export function nameProblem(name: string): 'empty' | 'tooLong' | null {
  if (name.trim() === '') return 'empty';
  return Array.from(name.trim()).length > MAX_FLOW_NAME ? 'tooLong' : null;
}

export interface ImportSummary {
  steps: number;
  /** The types that the flow holds with how many of each, in the order of the step list of the builder. */
  byType: { type: NodeType; count: number }[];
  parameters: number;
  schemaVersion: number;
}

export function summarizeFlow(definition: FlowDefinition): ImportSummary {
  const byType = NODE_TYPES.map((type) => ({ type, count: definition.nodes.filter((n) => n.type === type).length })).filter((t) => t.count > 0);
  return { steps: definition.nodes.length, byType, parameters: definition.parameters?.length ?? 0, schemaVersion: definition.schemaVersion };
}

/** What the dialog shows: no file yet, a file with errors (nothing is saved), or a flow that can be imported. */
export type ImportState =
  | { kind: 'empty' }
  | { kind: 'errors'; errors: FlowReadError[] }
  | { kind: 'valid'; definition: FlowDefinition; /** The name written in the file, which may be empty. */ fileName: string; summary: ImportSummary; warnings: FlowReadWarning[] };

/** The state for the text of the chosen file (`null` before a file is chosen). The same reader as the AI answer (SPEC 20.3). */
export function importStateOf(text: string | null, context: ReadContext): ImportState {
  if (text === null) return { kind: 'empty' };
  const read = readFlowText(text, context);
  if (!read.ok) return { kind: 'errors', errors: read.errors };
  return { kind: 'valid', definition: read.definition, fileName: read.name, summary: summarizeFlow(read.definition), warnings: read.warnings };
}

/** What the dialog needs of a chosen file; a `File` has both. */
export interface ChosenFile {
  name: string;
  size: number;
  text(): Promise<string>;
}

/** Reads the chosen file in the browser and checks it. A file above the limit is refused without being read into memory. */
export async function readImportFile(file: ChosenFile, context: ReadContext): Promise<ImportState> {
  if (file.size > MAX_TEXT_BYTES) return { kind: 'errors', errors: [{ message: TOO_LARGE_MESSAGE }] };
  return importStateOf(await file.text(), context);
}

/** The first `IMPORT_ERROR_LIMIT` errors and how many more there are. */
export function limitErrors<T>(errors: T[]): { shown: T[]; more: number } {
  return { shown: errors.slice(0, IMPORT_ERROR_LIMIT), more: Math.max(0, errors.length - IMPORT_ERROR_LIMIT) };
}

export type ImportOutcome =
  | { ok: true; flow: { id: string } }
  | {
      ok: false;
      /** `create`: the flow was not made (for example the flow limit). `save`: it was made and the definition could not be saved. */
      stage: 'create' | 'save';
      error: unknown;
      /** The flow that is still there because it could not be deleted again, else `null`. */
      leftover: { id: string; name: string } | null;
    };

/**
 * The sequence of SPEC 20.4 points 3 and 4: a personal flow with `createFlow`, then `saveFlowVersion` with the definition and the
 * first day. It never publishes and writes no change note. When the second call fails the new flow is deleted again, so no empty
 * flow stays. These are the calls that "Create flow" and "Save draft" make already; nothing else is sent.
 */
export async function importFlow(store: DataStore, input: { name: string; firstDay: string; definition: FlowDefinition }): Promise<ImportOutcome> {
  let flow;
  try {
    flow = await store.createFlow({ name: input.name.trim(), scope: 'personal' });
  } catch (error) {
    return { ok: false, stage: 'create', error, leftover: null };
  }
  try {
    await store.saveFlowVersion(flow.id, 1, { definition: input.definition, validFrom: input.firstDay });
    return { ok: true, flow: { id: flow.id } };
  } catch (error) {
    try {
      await store.deleteFlow(flow.id);
      return { ok: false, stage: 'save', error, leftover: null };
    } catch {
      return { ok: false, stage: 'save', error, leftover: { id: flow.id, name: flow.name } };
    }
  }
}
