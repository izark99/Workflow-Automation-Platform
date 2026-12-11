import { MAX_TABLE_FILE_BYTES, csvBytes, exportRefTable, versionFileName, xlsxBytes, XLSX_MIME } from '../../engine/reftable-io';
import type { ExportableTable } from '../../engine/reftable-io';
import type { XlsxJob, XlsxReply } from '../../engine/reftable-io/export-worker';
import type { Cell, Column } from '../../engine/types';

export type ExportKind = 'xlsx' | 'csv' | 'table';

export interface ExportFile {
  fileName: string;
  mime: string;
  bytes: Uint8Array;
}

export type ExportResult = { ok: true; file: ExportFile } | { ok: false; reason: 'tooLarge'; sizeMb: number; maxMb: number };

/**
 * The file for one item of the Export menu (SPEC 21.2). `versionNo` is the version that is open (xlsx and csv); the table file holds every
 * version. Rows in, bytes out; the xlsx is built in a worker (D188).
 */
export async function buildExportFile(kind: ExportKind, table: ExportableTable, versionNo: number): Promise<ExportResult> {
  if (kind === 'table') {
    const out = exportRefTable(table);
    if (!out.ok) return { ok: false, reason: 'tooLarge', sizeMb: Math.ceil(out.bytes / 1024 / 1024), maxMb: Math.round(MAX_TABLE_FILE_BYTES / 1024 / 1024) };
    return { ok: true, file: { fileName: out.fileName, mime: 'application/json', bytes: new TextEncoder().encode(out.text) } };
  }
  const version = table.versions.find((v) => v.versionNo === versionNo) ?? table.versions[0];
  if (!version) throw new Error('A table has no version to export.');
  const fileName = versionFileName(table.name, version.versionNo, kind);
  if (kind === 'xlsx') return { ok: true, file: { fileName, mime: XLSX_MIME, bytes: await buildXlsxInWorker(table.name, [...version.columns], version.rows.map((r) => [...r])) } };
  return { ok: true, file: { fileName, mime: 'text/csv;charset=utf-8', bytes: csvBytes(version.columns, version.rows) } };
}

/** The xlsx of a version, built in a worker so that a table of 50,000 rows does not freeze the page (D188). Falls back to the page where a worker cannot start. */
export async function buildXlsxInWorker(tableName: string, columns: Column[], rows: Cell[][]): Promise<Uint8Array> {
  if (typeof Worker === 'undefined') return xlsxBytes(tableName, columns, rows);
  return new Promise<Uint8Array>((resolve, reject) => {
    const worker = new Worker(new URL('../../engine/reftable-io/export-worker.ts', import.meta.url), { type: 'module' });
    const done = (): void => worker.terminate();
    worker.onmessage = (e: MessageEvent<XlsxReply>) => {
      done();
      if (e.data.ok) resolve(e.data.bytes);
      else reject(new Error(e.data.message));
    };
    worker.onerror = (e) => {
      done();
      reject(new Error(e.message));
    };
    worker.postMessage({ tableName, columns, rows } satisfies XlsxJob);
  });
}
