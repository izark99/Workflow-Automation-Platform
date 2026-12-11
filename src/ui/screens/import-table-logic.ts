import { MAX_TABLE_FILE_BYTES, MAX_TABLE_NAME, readRefTableFile } from '../../engine/reftable-io';
import type { ReadError, ReadTable, ReadWarning } from '../../engine/reftable-io';
import type { DataStore } from '../../store/types';

/** The errors that the dialog lists before it says "and N more" (SPEC 21.3). */
export const TABLE_ERROR_LIMIT = 20;

/** The name that a file suggests: the file name without `.reftable.json` or `.json`, cut to 100 characters. */
export function nameFromFile(fileName: string): string {
  const bare = fileName.replace(/\.reftable\.json$/i, '').replace(/\.json$/i, '').trim();
  return Array.from(bare).slice(0, MAX_TABLE_NAME).join('');
}

/** `name`, or `name (2)`, `name (3)` and so on while the name is taken (names are compared without regard to case). At most 100 characters. */
export function uniqueName(base: string, taken: readonly string[]): string {
  const used = new Set(taken.map((n) => n.trim().toLowerCase()));
  const name = Array.from(base.trim()).slice(0, MAX_TABLE_NAME).join('').trim();
  if (name !== '' && !used.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) {
    const suffix = ` (${n})`;
    const candidate = `${Array.from(name).slice(0, MAX_TABLE_NAME - suffix.length).join('').trimEnd()}${suffix}`;
    if (!used.has(candidate.trim().toLowerCase())) return candidate.trim();
  }
}

/** The rules of the field "Name": a name is needed, at most 100 characters, and not the name of a table that exists (SPEC 21.4 point 1). */
export function nameProblem(name: string, taken: readonly string[]): 'empty' | 'tooLong' | 'taken' | null {
  const n = name.trim();
  if (n === '') return 'empty';
  if (Array.from(n).length > MAX_TABLE_NAME) return 'tooLong';
  return taken.some((t) => t.trim().toLowerCase() === n.toLowerCase()) ? 'taken' : null;
}

export interface TableSummary {
  name: string;
  description: string;
  versions: { place: number; validFrom: string; validTo: string | null; rows: number; columns: number }[];
  rows: number;
}

export function summarizeTable(table: ReadTable): TableSummary {
  const versions = table.versions.map((v, i) => ({ place: i + 1, validFrom: v.validFrom, validTo: v.validTo, rows: v.rows.length, columns: v.columns.length }));
  return { name: table.name, description: table.description, versions, rows: versions.reduce((a, v) => a + v.rows, 0) };
}

/** What the dialog shows: no file yet, a file with errors (nothing is saved), or a table that can be imported. */
export type TableImportState =
  | { kind: 'empty' }
  | { kind: 'errors'; errors: ReadError[]; errorCount: number }
  | { kind: 'valid'; table: ReadTable; summary: TableSummary; warnings: ReadWarning[] };

export function importStateOf(text: string | null): TableImportState {
  if (text === null) return { kind: 'empty' };
  const read = readRefTableFile(text);
  if (!read.ok) return { kind: 'errors', errors: read.errors, errorCount: read.errorCount };
  return { kind: 'valid', table: read.table, summary: summarizeTable(read.table), warnings: read.warnings };
}

/** What the dialog needs of a chosen file; a `File` has both. */
export interface ChosenFile {
  name: string;
  size: number;
  text(): Promise<string>;
}

/** Reads the chosen file in the browser and checks it. A file above 40 MB is refused without being read into memory. */
export async function readTableFile(file: ChosenFile): Promise<TableImportState> {
  if (file.size > MAX_TABLE_FILE_BYTES) return { kind: 'errors', errors: [{ code: 'tooLarge', position: {}, params: { size: Math.round(file.size / 1024 / 1024), max: Math.round(MAX_TABLE_FILE_BYTES / 1024 / 1024) } }], errorCount: 1 };
  return importStateOf(await file.text());
}

/** The first `TABLE_ERROR_LIMIT` errors and how many more there are (the count of the reader may be higher than the list it keeps). */
export function limitErrors(errors: ReadError[], errorCount: number = errors.length): { shown: ReadError[]; more: number } {
  const shown = errors.slice(0, TABLE_ERROR_LIMIT);
  return { shown, more: Math.max(0, errorCount - shown.length) };
}

export type TableImportOutcome =
  | { ok: true; table: { id: string; name: string }; versions: number }
  | {
      ok: false;
      /** `create`: the table was not made, so nothing is saved. `versions`: the table was made and a later call failed. */
      stage: 'create' | 'versions';
      error: unknown;
      /** Set when the table was made: it stays for the admin to remove, and says how far the import went. */
      made: { id: string; name: string; versionsDone: number; versionsTotal: number } | null;
    };

/**
 * The sequence of SPEC 21.4 point 3, with methods that exist already: `createRefTable` (it makes version 1 as a draft), `saveRefTableVersion`
 * (the first day, the last day, the columns and the rows of that draft), then for each other version `createRefTableVersion` and
 * `saveRefTableVersion`. Every version is a draft, nothing is published, no link is made. When a call fails after the table was made, the table stays
 * and the outcome says how many versions were done.
 */
export async function importTable(store: DataStore, input: { name: string; table: ReadTable }): Promise<TableImportOutcome> {
  const { table } = input;
  const first = table.versions[0]!;
  let made;
  try {
    made = await store.createRefTable({ name: input.name.trim(), description: table.description, columns: first.columns });
  } catch (error) {
    return { ok: false, stage: 'create', error, made: null };
  }
  const info = { id: made.id, name: made.name };
  let done = 0;
  try {
    await store.saveRefTableVersion(made.id, 1, { validFrom: first.validFrom, validTo: first.validTo, columns: first.columns, rows: first.rows });
    done = 1;
    for (const v of table.versions.slice(1)) {
      const next = await store.createRefTableVersion(made.id, { validFrom: v.validFrom });
      const no = Math.max(...next.versions.map((x) => x.versionNo));
      await store.saveRefTableVersion(made.id, no, { validFrom: v.validFrom, validTo: v.validTo, columns: v.columns, rows: v.rows });
      done++;
    }
  } catch (error) {
    return { ok: false, stage: 'versions', error, made: { ...info, versionsDone: done, versionsTotal: table.versions.length } };
  }
  return { ok: true, table: info, versions: done };
}
