/** The table file: a whole reference table, with every version, as `.reftable.json` (SPEC 21.1 point 2). No React, no Supabase, no network. */
import type { Cell, ColumnType } from '../types';
import { tableFileName } from './export-data';

export const TABLE_FILE_FORMAT = 'data-flow-reference-table';
export const TABLE_FILE_VERSION = 1;
/** A table file above this many bytes is refused (SPEC 21.2 point 3). */
export const MAX_TABLE_FILE_BYTES = 40 * 1024 * 1024;

/** What the export needs of a table. A store record fits it; its id, link and other keys are never read. */
export interface ExportableTable {
  name: string;
  description: string;
  versions: readonly {
    versionNo: number;
    validFrom: string;
    validTo: string | null;
    status: 'draft' | 'published';
    columns: readonly { name: string; type: ColumnType }[];
    rows: readonly (readonly Cell[])[];
  }[];
}

export type TableFileResult =
  | { ok: true; text: string; fileName: string; bytes: number }
  /** The file would be above 40 MB: the message says to export the versions one by one as xlsx. */
  | { ok: false; reason: 'tooLarge'; bytes: number; maxBytes: number };

/** The text of the table file and its name. The same table gives the same text. */
export function exportRefTable(table: ExportableTable): TableFileResult {
  const versions = [...table.versions]
    .sort((a, b) => a.versionNo - b.versionNo)
    .map((v) => ({
      versionNo: v.versionNo,
      validFrom: v.validFrom,
      validTo: v.validTo,
      status: v.status,
      columns: v.columns.map((c) => ({ name: c.name, type: c.type })),
      rows: v.rows.map((row) => v.columns.map((_, i) => row[i] ?? null)),
    }));
  const text = `${JSON.stringify({ format: TABLE_FILE_FORMAT, formatVersion: TABLE_FILE_VERSION, name: table.name, description: table.description, versions }, null, 2)}\n`;
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > MAX_TABLE_FILE_BYTES) return { ok: false, reason: 'tooLarge', bytes, maxBytes: MAX_TABLE_FILE_BYTES };
  return { ok: true, text, fileName: tableFileName(table.name), bytes };
}
