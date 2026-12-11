import { MAX_TABLE_FILE_BYTES, csvBytes, exportRefTable, versionFileName, xlsxBytes, XLSX_MIME } from '../../engine/reftable-io';
import type { ExportableTable } from '../../engine/reftable-io';

export type ExportKind = 'xlsx' | 'csv' | 'table';

export interface ExportFile {
  fileName: string;
  mime: string;
  bytes: Uint8Array;
}

export type ExportResult = { ok: true; file: ExportFile } | { ok: false; reason: 'tooLarge'; sizeMb: number; maxMb: number };

/**
 * The file for one item of the Export menu (SPEC 21.2). `versionNo` is the version that is open (xlsx and csv); the table file holds every
 * version. Pure: rows in, bytes out, so it can move to a worker (T14.7).
 */
export function buildExportFile(kind: ExportKind, table: ExportableTable, versionNo: number): ExportResult {
  if (kind === 'table') {
    const out = exportRefTable(table);
    if (!out.ok) return { ok: false, reason: 'tooLarge', sizeMb: Math.ceil(out.bytes / 1024 / 1024), maxMb: Math.round(MAX_TABLE_FILE_BYTES / 1024 / 1024) };
    return { ok: true, file: { fileName: out.fileName, mime: 'application/json', bytes: new TextEncoder().encode(out.text) } };
  }
  const version = table.versions.find((v) => v.versionNo === versionNo) ?? table.versions[0];
  if (!version) throw new Error('A table has no version to export.');
  const fileName = versionFileName(table.name, version.versionNo, kind);
  if (kind === 'xlsx') return { ok: true, file: { fileName, mime: XLSX_MIME, bytes: xlsxBytes(table.name, version.columns, version.rows) } };
  return { ok: true, file: { fileName, mime: 'text/csv;charset=utf-8', bytes: csvBytes(version.columns, version.rows) } };
}
