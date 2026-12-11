// The writer of a sheet with a print layout (SPEC 16.1), with ExcelJS. No React. The normal writer (`export.ts`, SheetJS) is not used
// for a workbook that has a layout; it is used, as before, for one that has none.
//
// The file carries the plan of `plan.ts` in full: the width of every column, the height of every row, the scale as a number (not "fit to
// one page wide"), and a manual page break after every page. Excel measures nothing and decides no page: the pages of the file are the pages
// of the plan, which is what the preview draws.
import type { Workbook, Worksheet } from 'exceljs';
import type { Cell, Column, TableData } from '../../types';
import { loadExcelJS } from './load-exceljs';
import type { PrintLanguage } from './language';
import { FONT_POINTS } from './pagination';
import { EXTRA_COLUMN_WIDTH, MAX_COLUMN_WIDTH, MIN_COLUMN_WIDTH, PRINT_DATE_FORMAT, planPrint } from './plan';
import type { PrintPlan } from './plan';
import { addCanvasSheet } from './canvas/write-canvas';
import type { Margins, Paper, PrintSettings } from './settings';
import { resolvedTexts } from './tokens';
import type { TokenContext } from './tokens';

export type { PrintLanguage } from './language';
export { EXTRA_COLUMN_WIDTH, MAX_COLUMN_WIDTH, MIN_COLUMN_WIDTH, PRINT_DATE_FORMAT };
export { SIGN_SPACE_ROWS } from './signature-rows';
export { signerGroups } from './plan';

export interface PrintSheetInput {
  /** The sheet name. */
  name: string;
  table: TableData;
  /** Text columns whose plain numbers are written as numbers, as in the normal file (D27). */
  numberLikeText: readonly string[];
  print: PrintSettings;
  /** What the tokens of the header lines and the signature block stand for. */
  tokens: TokenContext;
}

export const NUMBER_FORMAT = 'General';
export const HEADER_FILL = 'FFE8EEF7';
export const BORDER_COLOR = 'FF8A94A6';

/** The footer of the pages: "Trang n/N" in Vietnamese, "Page n/N" in English. */
export const FOOTER: Readonly<Record<PrintLanguage, string>> = { vi: '&CTrang &P/&N', en: '&CPage &P/&N' };

/** The paper size codes of SpreadsheetML. */
export const PAPER_CODES: Readonly<Record<Paper, number>> = { Letter: 1, A3: 8, A4: 9 };

/** Margins in inches: left and right, top and bottom, header and footer (the three choices of Excel). */
export const MARGIN_INCHES: Readonly<Record<Margins, { side: number; topBottom: number; headerFooter: number }>> = {
  normal: { side: 0.7, topBottom: 0.75, headerFooter: 0.3 },
  narrow: { side: 0.25, topBottom: 0.75, headerFooter: 0.3 },
  wide: { side: 1, topBottom: 1, headerFooter: 0.5 },
};

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const PLAIN_NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?$/;

/** The date of an ISO text at midnight UTC, so that the time zone of the browser cannot move it by a day. */
function dateOf(iso: string): Date | undefined {
  const m = ISO_DATE.exec(iso);
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : undefined;
}

/** The value of a cell in the file, as the normal writer gives it: blank is absent, numbers, dates, booleans and text keep their type. */
export function valueOf(v: Cell, column: Column, numberLike: ReadonlySet<string>): string | number | boolean | Date | null {
  if (v === null || v === '') return null;
  if (column.type === 'number') return Number(v);
  if (column.type === 'boolean') return Boolean(v);
  if (column.type === 'date') return dateOf(String(v)) ?? String(v);
  if (numberLike.has(column.name) && PLAIN_NUMBER.test(String(v))) return Number(v);
  return String(v);
}

/** The letter of a column number: 1 is A, 27 is AA. */
export function columnLetter(n: number): string {
  let s = '';
  for (let k = n; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + ((k - 1) % 26)) + s;
  return s;
}

/** Writes the header row and the rows of the table, with the style of SPEC 16.1 item 3, and the height of each row from the plan. */
function writeTable(ws: Worksheet, input: PrintSheetInput, plan: PrintPlan): void {
  const { table } = input;
  const numberLike = new Set(input.numberLikeText);
  const thin = { style: 'thin' as const, color: { argb: BORDER_COLOR } };
  const border = { top: thin, left: thin, bottom: thin, right: thin };

  const header = ws.getRow(plan.sheet.tableHeader);
  header.height = plan.tableHeaderHeight;
  table.columns.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.name;
    cell.font = { bold: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
    cell.border = border;
    cell.alignment = { horizontal: c.type === 'number' ? 'right' : 'left', vertical: 'middle', wrapText: true };
  });
  header.commit();

  table.rows.forEach((row, r) => {
    const out = ws.getRow(plan.sheet.firstData + r);
    out.height = plan.rowHeights[r]!;
    table.columns.forEach((c, i) => {
      const cell = out.getCell(i + 1);
      const value = valueOf(row[i] ?? null, c, numberLike);
      if (value !== null) cell.value = value;
      cell.border = border;
      if (value instanceof Date) cell.numFmt = PRINT_DATE_FORMAT;
      else if (typeof value === 'number') cell.numFmt = NUMBER_FORMAT;
      cell.alignment = { horizontal: typeof value === 'number' || value instanceof Date ? 'right' : 'left', vertical: 'top', wrapText: typeof value === 'string' };
    });
    out.commit();
  });
  plan.columnWidths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
}

/** Writes the header lines in rows 1.., each merged across the table, with the height of the plan. */
function writeHeaderLines(ws: Worksheet, plan: PrintPlan): void {
  plan.headerLines.forEach((line, i) => {
    const row = ws.getRow(i + 1);
    const cell = row.getCell(1);
    cell.value = line.text === '' ? null : line.text;
    cell.font = { bold: line.bold, size: FONT_POINTS[line.size] };
    cell.alignment = { horizontal: line.align, vertical: 'middle', wrapText: true };
    if (plan.tableColumns > 1) ws.mergeCells(i + 1, 1, i + 1, plan.tableColumns);
    row.height = line.height;
    row.commit();
  });
  if (plan.headerLines.length > 0) ws.getRow(plan.headerLines.length + 1).height = 15;
}

/** Writes the signature block from its first row, with the heights of the plan. */
function writeSignatures(ws: Worksheet, plan: PrintPlan): void {
  const block = plan.block;
  if (!block || plan.sheet.blockStart === null) return;
  const columns = plan.columnWidths.length;
  const merge = (row: number, from: number, to: number): void => {
    if (to > from) ws.mergeCells(row, from, row, to);
  };
  if (plan.sheet.gap !== null) ws.getRow(plan.sheet.gap).height = 15;
  let r = plan.sheet.blockStart;
  for (const spec of block.rows) {
    const row = ws.getRow(r);
    row.height = spec.height;
    if (spec.kind === 'date' && block.dateLine) {
      row.getCell(1).value = block.dateLine.text;
      row.getCell(1).font = { italic: true };
      row.getCell(1).alignment = { horizontal: 'right', vertical: 'middle', wrapText: true };
      merge(r, 1, columns);
    } else if (spec.kind !== 'space' && spec.kind !== 'date') {
      block.signers.forEach((s) => {
        const text = spec.kind === 'title' ? s.title : spec.kind === 'line' ? s.line : s.name;
        const cell = row.getCell(s.from);
        cell.value = text === '' ? null : text;
        cell.font = spec.kind === 'line' ? { italic: true } : { bold: true };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        merge(r, s.from, s.to);
      });
    }
    row.commit();
    r += 1;
  }
}

/** Adds one sheet with its layout to the workbook. */
function addSheet(wb: Workbook, input: PrintSheetInput, language: PrintLanguage): PrintPlan | null {
  // A layout with a canvas is planned and written by its own path (SPEC 22.5); the Phase 9 path below stays as it is.
  if (input.print.canvas) {
    addCanvasSheet(wb, input, language);
    return null;
  }
  const ws = wb.addWorksheet(input.name);
  const print = resolvedTexts(input.print, input.tokens);
  const plan = planPrint({ columns: input.table.columns, rows: input.table.rows, numberLikeText: input.numberLikeText, print });
  writeHeaderLines(ws, plan);
  writeTable(ws, input, plan);
  writeSignatures(ws, plan);

  const m = MARGIN_INCHES[print.margins];
  ws.pageSetup = {
    paperSize: PAPER_CODES[print.paper],
    orientation: print.orientation,
    margins: { left: m.side, right: m.side, top: m.topBottom, bottom: m.topBottom, header: m.headerFooter, footer: m.headerFooter },
    // A number, not "fit to one page wide": the plan chose it, and Excel does not choose another.
    fitToPage: false,
    scale: plan.scale,
    showGridLines: false,
    horizontalCentered: false,
    printArea: `A1:${columnLetter(plan.columnWidths.length)}${plan.sheet.lastRow}`,
    ...(print.repeatHeader ? { printTitlesRow: `${plan.sheet.tableHeader}:${plan.sheet.tableHeader}` } : {}),
  };
  ws.views = [{ showGridLines: false }];
  // A break after the last row of each page: the pages of the file are the pages of the plan.
  for (const r of plan.breaks) ws.getRow(r).addPageBreak();
  if (print.pageNumbers) ws.headerFooter = { oddFooter: FOOTER[language] };
  return plan;
}

/** Writes a workbook of sheets that have a print layout. Loads ExcelJS on the first call. */
export async function buildPrintWorkbook(sheets: readonly PrintSheetInput[], language: PrintLanguage = 'vi'): Promise<Uint8Array> {
  const excel = await loadExcelJS();
  const wb = new excel.Workbook();
  wb.creator = 'Data Flow';
  for (const sheet of sheets) addSheet(wb, sheet, language);
  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}
