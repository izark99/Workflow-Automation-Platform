// Browser side of the acceptance test: runs the real engine, in the real browser runner, on files that the test hands
// in, and returns the output files. It has no knowledge of any dataset.
import * as XLSX from 'xlsx';
import './print-probe';
import type { ParameterValues } from '../src/engine/flow/parameter-values';
import { exportFlow } from '../src/engine/flow-io/export';
import { readFlowText } from '../src/engine/flow-io/read';
import { runFlow } from '../src/engine/run';
import { createBrowserRunner } from '../src/engine/runner/browser-runner';
import { buildOutputFiles } from '../src/engine/output/export';
import { prepareRun } from '../src/engine/versions';
import type { Cell, Column, ColumnType, TableData } from '../src/engine/types';

export interface RunArgs {
  flow: unknown;
  effectiveDate: string;
  /** Input files by the logical key of the Input step. */
  files: Record<string, { name: string; base64: string }>;
  /** A workbook that holds reference tables, one per sheet, valid from `validFrom` with no end date. */
  /** The values of the flow parameters, by key. */
  parameterValues?: ParameterValues;
  reference?: { base64: string; validFrom: string; sheets: string[] };
}

export type RunReply =
  | {
      ok: true;
      files: { name: string; base64: string }[];
      resolved: unknown;
      /**
       * `same`: the flow was exported, read back by the reader of the import (Phase 13) and is equal (a step that had no position
       * may have got one), and it is the read flow that ran. `unreadable`: the reader refused the flow, so the flow ran as it was.
       */
      roundTrip: 'same' | 'unreadable';
    }
  | { ok: false; code: string; message: string };

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const text = atob(b64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}
function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** A sheet as a table: the first row is the header, types follow the cells (all numbers, all dates, else text). */
function sheetToTable(ws: XLSX.WorkSheet): TableData {
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: null, blankrows: false });
  const header = (aoa[0] ?? []).map(String);
  const body = aoa.slice(1);
  const columns: Column[] = header.map((name, c) => {
    const values = body.map((row) => row[c]).filter((v) => v !== null && v !== '');
    let type: ColumnType = 'text';
    if (values.length > 0 && values.every((v) => typeof v === 'number')) type = 'number';
    else if (values.length > 0 && values.every((v) => v instanceof Date)) type = 'date';
    return { name, type };
  });
  const rows: Cell[][] = body.map((row) =>
    columns.map((col, c) => {
      const v = row[c] ?? null;
      if (v === null || v === '') return null;
      if (col.type === 'number') return v as number;
      if (col.type === 'date') return (v as Date).toISOString().slice(0, 10);
      return String(v);
    }),
  );
  return { columns, rows };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const omit = (o: Record<string, unknown>, key: string): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));

/** Equal as JSON, whatever the order of the keys. */
function sameJson(a: unknown, b: unknown): boolean {
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => sameJson(x, b[i]));
  if (isRecord(a)) {
    if (!isRecord(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => k in b && sameJson(a[k], b[k]));
  }
  return a === b;
}

/**
 * Every flow that an acceptance spec runs goes through the export and the reader of Phase 13 first, and the flow that ran is the
 * one that came back. A step with no position may get one; nothing else may change.
 */
function roundTrip(flow: unknown): { flow: unknown; status: 'same' | 'unreadable' } {
  if (!isRecord(flow) || !Array.isArray(flow.nodes)) return { flow, status: 'unreadable' };
  const text = exportFlow(flow as never, typeof flow.name === 'string' ? flow.name : 'flow', 1).text;
  const read = readFlowText(text, { refTableNames: [] });
  if (!read.ok) return { flow, status: 'unreadable' };
  const unpositioned = (d: unknown, ref: Record<string, unknown>) => ({
    ...(d as Record<string, unknown>),
    nodes: ((d as { nodes: Record<string, unknown>[] }).nodes).map((n, i) => {
      const had = isRecord((ref.nodes as unknown[])[i]) && 'position' in ((ref.nodes as Record<string, unknown>[])[i] as object);
      if (had) return n;
      return omit(n, 'position');
    }),
  });
  // `name` is set by the export (`flow` when the definition has none), so it is not compared.
  const expected = omit(flow, 'name');
  const got = omit(read.definition as unknown as Record<string, unknown>, 'name');
  if (!sameJson(unpositioned(expected, flow), unpositioned(got, flow))) {
    throw new Error('The export and the reader changed this flow: the round trip is not equal.');
  }
  return { flow: read.definition, status: 'same' };
}

async function run(args: RunArgs): Promise<RunReply> {
  const runner = await createBrowserRunner();
  try {
    const files = Object.fromEntries(
      Object.entries(args.files).map(([key, f]) => {
        // A File, as the file picker of the app gives it. DuckDB reads a csv from the File without copying it.
        const file = new File([fromBase64(f.base64)], f.name);
        return [key, { name: f.name, size: file.size, blob: file }];
      }),
    );
    const refTables = [];
    if (args.reference) {
      const wb = XLSX.read(fromBase64(args.reference.base64), { type: 'array', cellDates: true });
      for (const name of args.reference.sheets) {
        const ws = wb.Sheets[name];
        if (!ws) throw new Error(`The reference workbook has no sheet "${name}".`);
        const t = sheetToTable(ws);
        refTables.push({ name, versions: [{ versionNo: 1, validFrom: args.reference.validFrom, validTo: null, columns: t.columns, rows: t.rows }] });
      }
    }
    const trip = roundTrip(args.flow);
    const prepared = prepareRun({
      flowName: 'acceptance',
      flowVersions: [{ versionNo: 1, validFrom: '2000-01-01', validTo: null, definition: trip.flow }],
      refTables,
      effectiveDate: args.effectiveDate,
    });
    const result = await runFlow(runner, {
      flow: prepared.definition,
      effectiveDate: args.effectiveDate,
      parameterValues: args.parameterValues,
      files,
      refTables: prepared.refTables,
    });
    try {
      const out = await buildOutputFiles(result, prepared.definition as { nodes: never[] }, { flowName: 'acceptance', effectiveDate: args.effectiveDate, parameters: Object.fromEntries(Object.entries(args.parameterValues ?? {}).map(([k, v]) => [k, String(v)])), language: 'vi' });
      return { ok: true, files: out.map((f) => ({ name: f.name, base64: toBase64(f.bytes) })), resolved: prepared.resolved, roundTrip: trip.status };
    } finally {
      await result.dispose();
    }
  } catch (e) {
    const err = e as { code?: string; message?: string };
    return { ok: false, code: err.code ?? 'error', message: err.message ?? String(e) };
  } finally {
    await runner.close();
  }
}

declare global {
  interface Window {
    runDataset: (args: RunArgs) => Promise<RunReply>;
  }
}
window.runDataset = run;
const status = document.getElementById('status');
if (status) status.textContent = 'Ready';
