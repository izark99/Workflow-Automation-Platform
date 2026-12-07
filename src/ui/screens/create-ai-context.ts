import { headerNames, listSheets, readGrid } from '../../engine/refimport';
import type { BriefFile, BriefReferenceTable } from '../../engine/flow-io/brief/build-brief';
import type { RefTableView } from '../../store/types';

/**
 * The context that a person gives to the brief (SPEC 20.7 point 2): files with their columns and reference tables. Only names get through.
 * The file reader below reads the rows up to the header row and returns the header row alone, so a row of data has no way out of this
 * module, and the types of `BriefFile` and `BriefReferenceTable` have no place for one.
 */

export const MIN_REQUEST = 20;
export const MAX_REQUEST = 4000;
export const MAX_CONTEXT_FILES = 5;
export const MAX_LABEL = 60;

/** The length of a text in characters, as the person counts them. */
export const lengthOf = (text: string): number => Array.from(text).length;

/** Why the request cannot be used yet, or null. A request is trimmed before it is counted. */
export function requestProblem(request: string): 'tooShort' | 'tooLong' | null {
  const n = lengthOf(request.trim());
  if (n < MIN_REQUEST) return 'tooShort';
  return n > MAX_REQUEST ? 'tooLong' : null;
}

/** The label that a file suggests: its name without the extension, cut to the limit. The person edits it. */
export function labelFromFileName(fileName: string): string {
  const bare = fileName.replace(/\.(xlsx|csv)$/i, '').trim();
  return Array.from(bare).slice(0, MAX_LABEL).join('');
}

export interface ContextFile {
  /** Stable key for the list. */
  id: string;
  fileName: string;
  label: string;
  /** The sheets of the file; empty for a csv file. */
  sheets: string[];
  sheet: string;
  headerRow: number;
  /** All the column names of the header row, as the Input step will name them. */
  columns: string[];
  /** The names that the person left out. */
  leftOut: string[];
}

export interface FileColumns {
  sheets: string[];
  sheet: string;
  headerRow: number;
  columns: string[];
}

/**
 * The names of the columns of a file, for a sheet and a header row: the same names that the Input step makes (the text of each cell, and
 * `Column N` for a blank one, trailing blanks left out). Only the rows up to the header row are read, and only the header row is returned.
 * A file that cannot be read throws an error whose message says what to do.
 */
export async function readFileColumns(file: Blob & { name: string }, options: { sheet?: string; headerRow?: number } = {}): Promise<FileColumns> {
  const headerRow = options.headerRow ?? 1;
  const sheets = await listSheets(file);
  const sheet = sheets.length === 0 ? '' : sheets.includes(options.sheet ?? '') ? (options.sheet as string) : (sheets[0] as string);
  const grid = await readGrid(file, { ...(sheet === '' ? {} : { sheet }), maxRows: headerRow });
  const columns = headerNames(grid, headerRow).map((name, i) => (name === '' ? `Column ${i + 1}` : name));
  return { sheets, sheet, headerRow, columns };
}

/** A header row is a whole number from 1. */
export const headerRowProblem = (row: number): boolean => !Number.isInteger(row) || row < 1;

/** A name that appears twice (the Input step stops on it), by the exact text. */
export function repeatedColumns(columns: readonly string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const c of columns) (seen.has(c) ? repeated : seen).add(c);
  return [...repeated];
}

export const canAddFile = (files: readonly ContextFile[]): boolean => files.length < MAX_CONTEXT_FILES;

/** Leaves a name out, or puts it back. */
export function toggleColumn(file: ContextFile, name: string): ContextFile {
  return { ...file, leftOut: file.leftOut.includes(name) ? file.leftOut.filter((n) => n !== name) : [...file.leftOut, name] };
}

/** The files as the brief takes them: the label (trimmed; the file name when it is empty), the sheet, the header row, the names that stay. */
export function briefFiles(files: readonly ContextFile[]): BriefFile[] {
  return files.map((f) => ({
    label: f.label.trim() === '' ? labelFromFileName(f.fileName) : f.label.trim(),
    sheet: f.sheet,
    headerRow: f.headerRow,
    columns: f.columns.filter((c) => !f.leftOut.includes(c)),
  }));
}

/**
 * The columns of a table for the brief, only when the person may read it: `listRefTables` gives no version to a person who may not read
 * the rows (SPEC 12.1), and then the brief gets the name and the description alone. The newest published version is used, else the newest.
 */
export function tableColumns(table: Pick<RefTableView, 'versions'>): string[] | undefined {
  const published = table.versions.filter((v) => v.status === 'published');
  const pool = published.length > 0 ? published : table.versions;
  const latest = [...pool].sort((a, b) => b.versionNo - a.versionNo)[0];
  return latest ? latest.columns.map((c) => c.name) : undefined;
}

/** The ticked tables as the brief takes them, in the order of the list. A table the person may not read has no columns. */
export function briefTables(tables: readonly RefTableView[], ticked: ReadonlySet<string>): BriefReferenceTable[] {
  return tables
    .filter((t) => ticked.has(t.id))
    .map((t) => {
      const columns = tableColumns(t);
      return { name: t.name, description: t.description, ...(columns ? { columns } : {}) };
    });
}
