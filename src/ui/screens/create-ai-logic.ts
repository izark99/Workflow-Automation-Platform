import { buildFunctionDocs } from '../../engine/flow-io/brief/functions-docs';
import { buildBrief } from '../../engine/flow-io/brief/build-brief';
import type { BriefFile, BriefReferenceTable } from '../../engine/flow-io/brief/build-brief';
import { NODE_TYPES } from '../../engine/flow/types';
import { EXAMPLE_FLOWS } from '../../engine/flow-io/brief/examples';
import { en } from '../i18n/messages/en';

/** The file that "Download as file" writes (SPEC 20.7 point 3). */
export const BRIEF_FILE_NAME = 'flow-brief.md';

/** Above this many characters the dialog says that some chat apps cut a long message, and offers the file (SPEC 20.5 point 3). */
export const LONG_BRIEF = 100_000;

export type CreateAiStep = 1 | 2 | 3;

/**
 * The English description of every formula function, for the brief. The brief is a document for a model, so it is in English whatever the
 * language of the app: the text comes from the English catalog (`builder.fn.NAME`), the one that the function list of the builder also reads.
 */
export function englishFunctionDescriptions(): Record<string, string> {
  const names = buildFunctionDocs(() => '').map((d) => d.name);
  const catalog: Record<string, string> = en;
  return Object.fromEntries(names.map((name) => [name, catalog[`builder.fn.${name}`] ?? '']));
}

export interface BriefParts {
  request: string;
  files: readonly BriefFile[];
  tables: readonly BriefReferenceTable[];
}

/** The brief for what the person typed and chose. The request is trimmed at both ends, nothing else is changed. */
export function briefOf(parts: BriefParts): string {
  return buildBrief({ request: parts.request.trim(), files: parts.files, refTables: parts.tables, functionDescriptions: englishFunctionDescriptions() });
}

export const isLongBrief = (length: number): boolean => length > LONG_BRIEF;

export interface ContentLine {
  key: 'request' | 'files' | 'tables' | 'steps' | 'examples' | 'noRows';
  params: Record<string, number>;
}

/** The list "What is in it": the description, the files and their columns, the tables, the steps and functions, the examples, and "No data rows". */
export function contentsOf(parts: BriefParts): ContentLine[] {
  const lines: ContentLine[] = [{ key: 'request', params: {} }];
  if (parts.files.length > 0) lines.push({ key: 'files', params: { n: parts.files.length, m: parts.files.reduce((sum, f) => sum + f.columns.length, 0) } });
  if (parts.tables.length > 0) lines.push({ key: 'tables', params: { n: parts.tables.length } });
  lines.push({ key: 'steps', params: { steps: NODE_TYPES.length, functions: Object.keys(englishFunctionDescriptions()).length } });
  lines.push({ key: 'examples', params: { n: EXAMPLE_FLOWS.length } });
  lines.push({ key: 'noRows', params: {} });
  return lines;
}
