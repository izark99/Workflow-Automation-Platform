/** Writing the rows of one reference table version as an xlsx file (SPEC 21.1 point 1). No React, no Supabase, no network. */
import * as XLSX from 'xlsx';
import type { Cell, Column } from '../types';
import { cleanSheetName } from '../output/sheet-names';

/** The number format of a date cell. */
export const XLSX_DATE_FORMAT = 'yyyy-mm-dd';
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const EXCEL_EPOCH_OFFSET = 25569; // days from 1899-12-30 to 1970-01-01

/** Excel serial of an ISO date, computed in UTC, so the time zone of the browser cannot move it by a day. */
function serial(iso: string): number | undefined {
  const m = ISO_DATE.exec(iso);
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000 + EXCEL_EPOCH_OFFSET : undefined;
}

function cellOf(type: Column['type'], v: Cell | undefined): XLSX.CellObject | undefined {
  if (v === null || v === undefined || v === '') return undefined; // an empty cell is absent
  if (type === 'number') return { t: 'n', v: Number(v) };
  if (type === 'boolean') return { t: 'b', v: Boolean(v) };
  if (type === 'date') {
    const s = serial(String(v));
    return s === undefined ? { t: 's', v: String(v) } : { t: 'n', v: s, z: XLSX_DATE_FORMAT };
  }
  // SheetJS writes a carriage return as `_x000d_`, which the Phase 5 reader keeps as that text; a line break in an Excel cell is a line feed anyway (D186).
  return { t: 's', v: String(v).replace(/\r\n?/g, '\n') };
}

/** The bytes of an xlsx file with one sheet named after the table: a header row, then typed cells. The same input gives the same bytes. */
/**
 * Text goes through the shared strings table (bookSST): SheetJS otherwise writes a text with a line break or a space at its end as
 * `<v xml:space="preserve">`, which the Phase 5 reader does not read (D186).
 */
export function xlsxBytes(tableName: string, columns: readonly Column[], rows: readonly (readonly Cell[])[]): Uint8Array {
  const ws: XLSX.WorkSheet = {};
  columns.forEach((c, col) => {
    ws[XLSX.utils.encode_cell({ r: 0, c: col })] = { t: 's', v: c.name };
  });
  rows.forEach((row, i) => {
    columns.forEach((c, col) => {
      const cell = cellOf(c.type, row[col]);
      if (cell) ws[XLSX.utils.encode_cell({ r: i + 1, c: col })] = cell;
    });
  });
  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: Math.max(0, columns.length - 1) } });
  ws['!cols'] = columns.map((c) => ({ wch: Math.min(50, Math.max(8, c.name.length + 2)) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, cleanSheetName(tableName));
  return new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx', bookSST: true }) as ArrayBuffer);
}
