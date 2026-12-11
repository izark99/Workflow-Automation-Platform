// The plan of a printed sheet (SPEC 16.1): the one place that decides how a report is laid out on paper. The writer writes this plan into the
// file, every part of it explicitly (the widths, the height of each row, the scale, a break after each page), so that Excel has nothing left to
// decide; the preview draws the same plan. No React, no ExcelJS.
import type { Cell, Column } from '../../types';
import { FONT_POINTS, LINE_POINTS, ROW_POINTS, columnPoints, printableArea } from './pagination';
import type { PrintSettings, PrintSigner } from './settings';
import { SIGN_SPACE_ROWS } from './signature-rows';
import { columnRoomPx, wrapLines } from './text-measure';

export const MIN_COLUMN_WIDTH = 8;
export const MAX_COLUMN_WIDTH = 50;
/** The width of a column that the signature block adds to the right of a narrow table, in characters. */
export const EXTRA_COLUMN_WIDTH = 12;
/** The date format of a printed report: one form, whatever the language (`dd/mm/yyyy`). */
export const PRINT_DATE_FORMAT = 'dd/mm/yyyy';
/** The lowest percentage that Excel accepts. */
export const MIN_SCALE = 10;
/**
 * The columns are planned 6 % wider than their width in Excel's own units. Excel counts 7 pixels a character; LibreOffice, which prints the same
 * file, measured up to 5 % more. A scale that fits the columns to the last point would split the page in one of them, so the plan keeps this air.
 */
export const COLUMN_AIR = 1.06;
/** Points left free at the bottom of each page, so that the rounding of Excel never makes a page of its own out of a row. */
export const PAGE_SAFETY_POINTS = 6;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const PLAIN_NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?$/;

/** What a cell shows in the file, as text: dates as `dd/mm/yyyy`, numbers as they are, booleans as TRUE and FALSE, blank as nothing. */
export function displayText(v: Cell, column: Column, numberLike: ReadonlySet<string>): string {
  if (v === null || v === undefined || v === '') return '';
  if (column.type === 'number') return String(Number(v));
  if (column.type === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (column.type === 'date') {
    const m = ISO_DATE.exec(String(v));
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v);
  }
  if (numberLike.has(column.name) && PLAIN_NUMBER.test(String(v))) return String(Number(v));
  return String(v);
}

/** A cell that holds text wraps inside its column; a number, a date and a boolean do not. */
export const wrapsText = (v: Cell, column: Column, numberLike: ReadonlySet<string>): boolean => {
  if (v === null || v === undefined || v === '') return false;
  if (column.type === 'number' || column.type === 'boolean' || column.type === 'date') return false;
  return !(numberLike.has(column.name) && PLAIN_NUMBER.test(String(v)));
};

/** The footer of a page as it is printed: "Trang 2/5" in Vietnamese, "Page 2/5" in English. */
export const footerText = (language: 'vi' | 'en', n: number, total: number): string => `${language === 'vi' ? 'Trang' : 'Page'} ${n}/${total}`;

/** The columns of each signer: the block is cut in equal groups, the first groups take the columns that are left over. */
export function signerGroups(columns: number, signers: number): { from: number; to: number }[] {
  const base = Math.floor(columns / signers);
  const extra = columns % signers;
  const out: { from: number; to: number }[] = [];
  let from = 1;
  for (let i = 0; i < signers; i++) {
    const to = from + base + (i < extra ? 1 : 0) - 1;
    out.push({ from, to });
    from = to + 1;
  }
  return out;
}

export interface PlanInput {
  columns: readonly Column[];
  rows: readonly (readonly Cell[])[];
  numberLikeText: readonly string[];
  /** The layout with its tokens already replaced. */
  print: PrintSettings;
}

export interface PlannedHeaderLine {
  text: string;
  align: 'left' | 'center' | 'right';
  bold: boolean;
  size: 'normal' | 'large' | 'xlarge';
  lines: string[];
  /** The height of the row in points. */
  height: number;
}

export type BlockRowKind = 'date' | 'title' | 'line' | 'space' | 'name';

export interface PlannedBlock {
  dateLine: { text: string; lines: string[] } | null;
  signers: { title: string; line: string; name: string; titleLines: string[]; lineLines: string[]; nameLines: string[]; from: number; to: number }[];
  rows: { kind: BlockRowKind; height: number }[];
  /** The height of the whole block in points. */
  height: number;
}

export interface PlannedPage {
  /** 1-based, in the order that Excel prints: down the first column group, then the next group. */
  number: number;
  /** The data rows on this page: indexes `from` to `to` (excluded). */
  from: number;
  to: number;
  /** The header lines are on this page (the first page of a column group). */
  headerLines: boolean;
  /** The header row of the table is on this page (the first page, and every page when it repeats). */
  tableHeader: boolean;
  block: boolean;
  /** The columns on this page, 0-based, `to` excluded. */
  columns: { from: number; to: number };
}

/** Where things are on the sheet (rows are 1-based). */
export interface SheetRows {
  headerLines: number;
  tableHeader: number;
  firstData: number;
  lastTable: number;
  /** The blank row before the block, or null when the block opens a page of its own. */
  gap: number | null;
  blockStart: number | null;
  lastRow: number;
}

export interface PrintPlan {
  /** The width of each column in characters (the table, then the columns that the block adds). */
  columnWidths: number[];
  tableColumns: number;
  scale: number;
  /** The paper in points, the orientation applied. */
  page: { width: number; height: number };
  printable: { width: number; height: number };
  headerLines: PlannedHeaderLine[];
  tableHeaderLines: string[][];
  tableHeaderHeight: number;
  rowHeights: number[];
  block: PlannedBlock | null;
  pages: PlannedPage[];
  /** The rows after which the sheet has a manual page break. */
  breaks: number[];
  sheet: SheetRows;
  /** The columns do not fit one page wide and the layout does not ask to fit them. */
  widthOverflow: boolean;
}

export function textColumnWidths(input: PlanInput): number[] {
  const numberLike = new Set(input.numberLikeText);
  const widths = input.columns.map((c) => c.name.length);
  const n = Math.min(200, input.rows.length);
  for (let r = 0; r < n; r++) {
    const row = input.rows[r]!;
    input.columns.forEach((c, i) => {
      widths[i] = Math.max(widths[i]!, displayText(row[i] ?? null, c, numberLike).length);
    });
  }
  return widths.map((w) => Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, w + 2)));
}

const px = (chars: number): number => chars * 7 + 5;
const sumPx = (widths: readonly number[], from: number, to: number): number => widths.slice(from, to).reduce((s, w) => s + px(w), 0);
export const room = (widths: readonly number[], from: number, to: number): number => Math.max(1, sumPx(widths, from, to) - 6);
export const rowPoints = (lines: number): number => Math.max(1, lines) * ROW_POINTS;

function planBlock(print: PrintSettings, widths: readonly number[], blockColumns: number): PlannedBlock | null {
  if (print.signers.length === 0) return null;
  const groups = signerGroups(blockColumns, print.signers.length);
  const signers = print.signers.map((s: PrintSigner, i) => {
    const g = groups[i]!;
    const w = room(widths, g.from - 1, g.to);
    return { ...s, titleLines: wrapLines(s.title, w, 11, true), lineLines: wrapLines(s.line, w, 11, false), nameLines: wrapLines(s.name, w, 11, true), from: g.from, to: g.to };
  });
  const rows: PlannedBlock['rows'] = [];
  const dateLine = print.dateLine.trim() === '' ? null : { text: print.dateLine, lines: wrapLines(print.dateLine, room(widths, 0, blockColumns), 11, false) };
  if (dateLine) rows.push({ kind: 'date', height: rowPoints(dateLine.lines.length) });
  rows.push({ kind: 'title', height: rowPoints(Math.max(...signers.map((s) => s.titleLines.length))) });
  rows.push({ kind: 'line', height: rowPoints(Math.max(...signers.map((s) => s.lineLines.length))) });
  for (let i = 0; i < SIGN_SPACE_ROWS; i++) rows.push({ kind: 'space', height: ROW_POINTS });
  if (print.signers.some((s) => s.name.trim() !== '')) rows.push({ kind: 'name', height: rowPoints(Math.max(...signers.map((s) => s.nameLines.length))) });
  return { dateLine, signers, rows, height: rows.reduce((sum, r) => sum + r.height, 0) };
}

/** Decides the layout of the report: widths, row heights, the scale and the pages. The same input always gives the same plan. */
export function planPrint(input: PlanInput): PrintPlan {
  const { print } = input;
  const numberLike = new Set(input.numberLikeText);
  const tableColumns = Math.max(1, input.columns.length);
  const tableWidths = textColumnWidths(input);
  const blockColumns = print.signers.length > 0 ? Math.max(tableColumns, print.signers.length) : tableColumns;
  const widths = [...tableWidths];
  while (widths.length < blockColumns) widths.push(EXTRA_COLUMN_WIDTH);
  if (input.columns.length === 0) widths[0] = MIN_COLUMN_WIDTH;

  // The geometry of the paper.
  const area = printableArea({ paper: print.paper, orientation: print.orientation, margins: print.margins, fitWidth: print.fitWidth });
  const sheetWidthPts = widths.reduce((s, w) => s + columnPoints(w), 0) * COLUMN_AIR;
  const scale = print.fitWidth ? Math.min(100, Math.max(MIN_SCALE, Math.floor((100 * area.width) / sheetWidthPts))) : 100;
  const widthOverflow = !print.fitWidth && sheetWidthPts > area.width;
  const capacity = Math.floor((area.height * 100) / scale) - PAGE_SAFETY_POINTS;

  // The heights of the rows: what is above the table, the header row, each row, the block.
  const totalRoom = room(widths, 0, tableColumns);
  const headerLines: PlannedHeaderLine[] = print.header.map((l) => {
    const lines = wrapLines(l.text, totalRoom, FONT_POINTS[l.size], l.bold);
    return { text: l.text, align: l.align, bold: l.bold, size: l.size, lines, height: lines.length * LINE_POINTS[l.size] };
  });
  const above = headerLines.length === 0 ? 0 : headerLines.reduce((s, l) => s + l.height, 0) + ROW_POINTS;
  const tableHeaderLines = input.columns.map((c, i) => wrapLines(c.name, columnRoomPx(widths[i]!), 11, true));
  const tableHeaderHeight = rowPoints(Math.max(1, ...tableHeaderLines.map((l) => l.length)));
  const rowHeights = input.rows.map((row) => {
    let lines = 1;
    for (let i = 0; i < input.columns.length; i++) {
      const c = input.columns[i]!;
      const v = row[i] ?? null;
      if (!wrapsText(v, c, numberLike)) continue;
      const text = String(v);
      const r = columnRoomPx(widths[i]!);
      // A text that fits on a line and has no break is one line, without the work of wrapping it.
      if (!text.includes('\n') && wrapLines(text, r).length === 1) continue;
      lines = Math.max(lines, wrapLines(text, r).length);
    }
    return rowPoints(lines);
  });
  const block = planBlock(print, widths, blockColumns);

  // The pages down the sheet: rows go on a page while they fit, and the signature block goes on the last page when it fits there.
  const titles = print.repeatHeader ? tableHeaderHeight : 0;
  const vertical: { from: number; to: number; block: boolean }[] = [];
  let from = 0;
  let used = above + tableHeaderHeight;
  rowHeights.forEach((h, i) => {
    if (used + h > capacity && i > from) {
      vertical.push({ from, to: i, block: false });
      from = i;
      used = titles;
    }
    used += h;
  });
  let blockOnLast = false;
  let blockOnOwnPage = false;
  if (block) {
    if (used + ROW_POINTS + block.height <= capacity) blockOnLast = true;
    else blockOnOwnPage = true;
  }
  vertical.push({ from, to: rowHeights.length, block: blockOnLast });
  if (blockOnOwnPage) vertical.push({ from: rowHeights.length, to: rowHeights.length, block: true });

  // The columns across the pages (more than one group only when they do not fit and the layout does not ask to fit them).
  const groups: { from: number; to: number }[] = [];
  if (widthOverflow) {
    let g = 0;
    let acc = 0;
    widths.forEach((w, i) => {
      const pts = columnPoints(w) * COLUMN_AIR;
      if (acc + pts > area.width && i > g) {
        groups.push({ from: g, to: i });
        g = i;
        acc = 0;
      }
      acc += pts;
    });
    groups.push({ from: g, to: widths.length });
  } else groups.push({ from: 0, to: widths.length });

  const pages: PlannedPage[] = [];
  for (const group of groups) {
    vertical.forEach((v, k) => {
      pages.push({ number: pages.length + 1, from: v.from, to: v.to, headerLines: k === 0, tableHeader: k === 0 || print.repeatHeader, block: v.block, columns: group });
    });
  }

  // Where it all is on the sheet, and the breaks after each page.
  const lines = headerLines.length;
  const tableHeader = lines === 0 ? 1 : lines + 2;
  const lastTable = tableHeader + rowHeights.length;
  const blockStart = block ? (blockOnOwnPage ? lastTable + 1 : lastTable + 2) : null;
  const lastRow = block && blockStart !== null ? blockStart + block.rows.length - 1 : lastTable;
  const breaks = vertical.slice(0, -1).map((v) => tableHeader + v.to);
  return {
    columnWidths: widths,
    tableColumns,
    scale,
    page: area.page,
    printable: { width: area.width, height: area.height },
    headerLines,
    tableHeaderLines,
    tableHeaderHeight,
    rowHeights,
    block,
    pages,
    breaks,
    sheet: { headerLines: lines, tableHeader, firstData: tableHeader + 1, lastTable, gap: block && !blockOnOwnPage ? lastTable + 1 : null, blockStart, lastRow },
    widthOverflow,
  };
}

/** The lines of each cell of a row, as the plan wraps them, for the preview: the text, its lines and its alignment. */
export function planRowCells(plan: PrintPlan, columns: readonly Column[], numberLikeText: readonly string[], row: readonly Cell[]): { text: string; lines: string[]; align: 'left' | 'right' }[] {
  const numberLike = new Set(numberLikeText);
  return columns.map((c, i) => {
    const v = row[i] ?? null;
    const text = displayText(v, c, numberLike);
    const lines = wrapsText(v, c, numberLike) ? wrapLines(text, columnRoomPx(plan.columnWidths[i]!), 11, false) : [text];
    return { text, lines, align: c.type === 'number' || c.type === 'date' ? ('right' as const) : ('left' as const) };
  });
}
