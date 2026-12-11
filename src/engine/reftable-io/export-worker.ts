/// <reference lib="webworker" />
// A module worker that builds the xlsx file of one version, so that writing 50,000 rows does not freeze the page (D188). No network.
import type { Cell, Column } from '../types';
import { xlsxBytes } from './export-xlsx';

export interface XlsxJob {
  tableName: string;
  columns: Column[];
  rows: Cell[][];
}
export type XlsxReply = { ok: true; bytes: Uint8Array } | { ok: false; message: string };

self.onmessage = (e: MessageEvent<XlsxJob>): void => {
  try {
    const bytes = xlsxBytes(e.data.tableName, e.data.columns, e.data.rows);
    const reply: XlsxReply = { ok: true, bytes };
    (self as DedicatedWorkerGlobalScope).postMessage(reply, [bytes.buffer]);
  } catch (err) {
    const reply: XlsxReply = { ok: false, message: err instanceof Error ? err.message : String(err) };
    (self as DedicatedWorkerGlobalScope).postMessage(reply);
  }
};
