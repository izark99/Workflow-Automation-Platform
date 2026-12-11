// T15.1b: THROW-AWAY spike of the model of the print layout editor (SPEC 22). It answers one question: can objects on a grid, with page modes, one
// table and images, be planned once so that the preview and the cells of the xlsx file say the same? It is replaced by the real plan (T15.4) and
// the real writer (T15.5); nothing imports it except its own test. The geometry (paper, margins, points) is the one of Phase 9.
import { columnPoints, printableArea, ROW_POINTS } from './pagination';
import { COLUMN_AIR, MIN_SCALE, PAGE_SAFETY_POINTS } from './plan';
import type { Margins, Orientation, Paper } from './settings';
import { loadExcelJS } from './load-exceljs';

export type Mode = 'first' | 'every' | 'last' | 'follows';
export type Kind = 'text' | 'signatures' | 'image' | 'pageNumbers';

export interface SObj {
  id: string;
  kind: Kind;
  /** 1-based column and row of the top left cell on the template page, and the size in cells. */
  col: number;
  cols: number;
  row: number;
  rows: number;
  mode: Mode;
  text?: string;
  signers?: number;
  align?: 'left' | 'center' | 'right';
}

export interface SLayout {
  paper: Paper;
  orientation: Orientation;
  margins: Margins;
  /** The first column of the table (1 unless the table is moved sideways) and its first row (its header row) on the template page. */
  tableCol: number;
  tableRow: number;
  tableCols: number;
  repeatHeader: boolean;
  objects: SObj[];
}

export interface STable {
  rows: number;
  /** The height of each data row in points (15 when absent). */
  heights?: number[];
}

/** One thing that is drawn: a cell or a merge of cells, or the anchor of an image, with its place on the sheet and on the page. */
export interface SItem {
  id: string;
  kind: 'text' | 'image';
  c1: number;
  c2: number;
  r1: number;
  r2: number;
  text: string;
}

export interface SPlan {
  warnings: string[];
  columnWidths: number[];
  scale: number;
  capacity: number;
  /** The rows that Excel repeats on every page after the first (print titles), or null. */
  titles: { from: number; to: number } | null;
  /** The physical rows of each page (1-based, inclusive). */
  pages: { number: number; firstRow: number; lastRow: number; dataFrom: number; dataTo: number }[];
  rowHeights: number[];
  lastRow: number;
  breaks: number[];
  tableHeaderRow: number;
  items: SItem[];
  footer: { align: 'left' | 'center' | 'right' } | null;
}

export const WIDTH_CHARS = 12;
const MAX_ROW_POINTS = 400;

const spanEnd = (o: SObj): number => o.row + o.rows - 1;

/** The rules where the modes meet the table (recorded in D189). Returns the objects as they are placed, and the warnings. */
export function placeObjects(layout: SLayout): { objects: SObj[]; warnings: string[] } {
  const warnings: string[] = [];
  const T = layout.tableRow;
  const out: SObj[] = [];
  for (const src of layout.objects) {
    const o = { ...src };
    if (o.kind === 'pageNumbers') {
      out.push(o);
      continue;
    }
    const overlapsTable = o.row <= T && spanEnd(o) >= T;
    if (overlapsTable) {
      warnings.push(`${o.id}: moved below the table (it covered the first row of the table)`);
      o.row = T + 1;
    }
    if (o.row < T && (o.mode === 'last' || o.mode === 'follows')) {
      warnings.push(`${o.id}: mode ${o.mode} needs a place below the table; moved there`);
      o.row = T + 1;
    }
    if (o.row < T && o.mode === 'every' && o.kind === 'image') {
      warnings.push(`${o.id}: an image above the table is not repeated by the print titles; mode set to first page`);
      o.mode = 'first';
    }
    out.push(o);
  }
  // A first-page object above the table that sits at or below the first row of the band is inside the repeated rows: it would repeat.
  const band = Math.min(Infinity, ...out.filter((o) => o.kind !== 'pageNumbers' && o.row < T && o.mode === 'every').map((o) => o.row));
  for (const o of out) {
    if (o.kind !== 'pageNumbers' && o.row < T && o.mode === 'first' && spanEnd(o) >= band) {
      warnings.push(`${o.id}: a first-page object cannot sit inside the repeated band; moved below the table`);
      o.row = T + 1;
    }
  }
  // Collisions between two objects (an image is exempt): the later one goes to the next free row below.
  const placed: SObj[] = [];
  for (const o of out.sort((a, b) => a.row - b.row || a.col - b.col)) {
    if (o.kind !== 'image' && o.kind !== 'pageNumbers') {
      const hit = (p: SObj): boolean => p.kind !== 'image' && p.kind !== 'pageNumbers' && p.mode === o.mode && o.col <= p.col + p.cols - 1 && p.col <= o.col + o.cols - 1 && o.row <= spanEnd(p) && p.row <= spanEnd(o);
      let guard = 0;
      while (placed.some(hit) && guard++ < 200) o.row += 1;
      if (guard > 0) warnings.push(`${o.id}: moved to row ${o.row}, the first free place`);
    }
    placed.push(o);
  }
  return { objects: placed, warnings };
}

/** The height of a stack of objects, with the gaps that the template page has between them (the first starts after `after`). */
function stack(objs: readonly SObj[], after: number): { items: { o: SObj; offset: number }[]; rows: number } {
  const items: { o: SObj; offset: number }[] = [];
  let end = after;
  let used = 0;
  for (const o of [...objs].sort((a, b) => a.row - b.row)) {
    const gap = Math.max(0, o.row - end - 1);
    used += gap;
    items.push({ o, offset: used });
    used += o.rows;
    end = Math.max(end, spanEnd(o));
  }
  return { items, rows: used };
}

export function planSpike(layout: SLayout, table: STable): SPlan {
  const { objects, warnings } = placeObjects(layout);
  const T = layout.tableRow;
  const grid = objects.filter((o) => o.kind !== 'pageNumbers');
  const pageNumbers = objects.find((o) => o.kind === 'pageNumbers');
  const top = grid.filter((o) => o.row < T);
  const bottom = grid.filter((o) => o.row > T);
  const cols = Math.max(layout.tableCol + layout.tableCols - 1, ...grid.map((o) => o.col + o.cols - 1));
  const columnWidths = Array.from({ length: cols }, () => WIDTH_CHARS);
  const area = printableArea({ paper: layout.paper, orientation: layout.orientation, margins: layout.margins, fitWidth: true });
  const widthPts = columnWidths.reduce((s, w) => s + columnPoints(w), 0) * COLUMN_AIR;
  const scale = Math.min(100, Math.max(MIN_SCALE, Math.floor((100 * area.width) / widthPts)));
  const capacity = Math.floor((area.height * 100) / scale) - PAGE_SAFETY_POINTS;

  // The rows that repeat: from the first object of the band to the header row (the header row alone when the table repeats its header).
  const bandTop = Math.min(Infinity, ...top.filter((o) => o.mode === 'every').map((o) => o.row));
  const titles = Number.isFinite(bandTop) ? { from: bandTop, to: layout.repeatHeader ? T : T - 1 } : layout.repeatHeader ? { from: T, to: T } : null;
  const titlesH = titles ? (titles.to - titles.from + 1) * ROW_POINTS : 0;

  const bandRows = (page: number, isLast: boolean, withFollows: boolean): ReturnType<typeof stack> => {
    const fits = (o: SObj): boolean => o.mode === 'every' || (o.mode === 'first' && page === 1) || (o.mode === 'last' && isLast) || (o.mode === 'follows' && withFollows);
    return stack(bottom.filter(fits), T);
  };
  // Where the objects that follow the table go, and the band that sits at the foot of a page.
  const follows = bottom.filter((o) => o.mode === 'follows');
  const footNonLast = (page: number): number => stack(bottom.filter((o) => o.mode === 'every' || (o.mode === 'first' && page === 1)), T).rows * ROW_POINTS;
  const followH = stack(follows, T).rows * ROW_POINTS;
  const foot = (page: number, isLast: boolean): number => bandRows(page, isLast, false).rows * ROW_POINTS;

  const heights = Array.from({ length: table.rows }, (_, i) => table.heights?.[i] ?? ROW_POINTS);
  const used0 = (page: number): number => (page === 1 ? T * ROW_POINTS : titlesH);
  const splits: { from: number; to: number }[] = [];
  let from = 0;
  let page = 1;
  let used = used0(1);
  heights.forEach((h, i) => {
    if (used + h > capacity - footNonLast(page) && i > from) {
      splits.push({ from, to: i });
      from = i;
      page += 1;
      used = used0(page);
    }
    used += h;
  });
  splits.push({ from, to: heights.length });
  // The last page takes what follows the table and the objects of the last page when they fit; if they do not, a page of their own.
  if (used + followH + (foot(page, true) - footNonLast(page)) > capacity - footNonLast(page)) {
    page += 1;
    used = used0(page);
    splits.push({ from: heights.length, to: heights.length });
    if (used + followH + foot(page, true) > capacity) warnings.push('the objects that follow the table are taller than a page');
  }

  // The physical rows, page by page.
  const rowHeights: number[] = [];
  const pages: SPlan['pages'] = [];
  const items: SItem[] = [];
  const push = (h: number): number => rowHeights.push(h);
  const putText = (o: SObj, r: number): void => {
    if (o.kind === 'signatures') {
      // A signer needs a column: the editor does not let the signers be more than the columns of the object.
      const n = Math.max(1, Math.min(o.signers ?? 1, o.cols));
      const base = Math.floor(o.cols / n);
      let c = o.col;
      for (let i = 0; i < n; i++) {
        const w = base + (i < o.cols % n ? 1 : 0);
        items.push({ id: `${o.id}.${i}.title`, kind: 'text', c1: c, c2: c + w - 1, r1: r, r2: r, text: `${o.text ?? 'Signer'} ${i + 1}` });
        items.push({ id: `${o.id}.${i}.line`, kind: 'text', c1: c, c2: c + w - 1, r1: r + 1, r2: r + 1, text: '(sign)' });
        c += w;
      }
    } else if (o.kind === 'image') items.push({ id: o.id, kind: 'image', c1: o.col, c2: o.col + o.cols - 1, r1: r, r2: r + o.rows - 1, text: 'image' });
    else items.push({ id: o.id, kind: 'text', c1: o.col, c2: o.col + o.cols - 1, r1: r, r2: r + o.rows - 1, text: o.text ?? o.id });
  };
  const writeStack = (s: ReturnType<typeof stack>): void => {
    const start = rowHeights.length + 1;
    for (let i = 0; i < s.rows; i++) push(ROW_POINTS);
    for (const { o, offset } of s.items) putText(o, start + offset);
  };
  // Page 1: the rows above the table (blank rows and the objects), then the header row.
  for (let r = 1; r < T; r++) push(ROW_POINTS);
  for (const o of top) putText(o, o.row);
  push(ROW_POINTS);
  const tableHeaderRow = T;
  splits.forEach((s, k) => {
    const n = k + 1;
    const isLast = n === splits.length;
    const firstRow = n === 1 ? 1 : rowHeights.length + 1;
    const dataFrom = rowHeights.length + 1;
    for (let i = s.from; i < s.to; i++) push(heights[i]!);
    const dataTo = rowHeights.length;
    let usedHere = used0(n) + heights.slice(s.from, s.to).reduce((a, b) => a + b, 0);
    if (isLast) {
      // The objects that follow the table, then the space that pushes the foot of the page down.
      const f = stack(follows, T);
      if (f.rows > 0) {
        writeStack(f);
        usedHere += f.rows * ROW_POINTS;
      }
      let filler = capacity - usedHere - foot(n, true);
      while (filler >= 1) {
        const h = Math.min(MAX_ROW_POINTS, filler);
        push(h);
        filler -= h;
      }
      writeStack(bandRows(n, true, false));
    } else writeStack(bandRows(n, false, false));
    pages.push({ number: n, firstRow, lastRow: rowHeights.length, dataFrom, dataTo });
  });
  const breaks = pages.slice(0, -1).map((p) => p.lastRow);
  return { warnings, columnWidths, scale, capacity, titles, pages, rowHeights, lastRow: rowHeights.length, breaks, tableHeaderRow, items, footer: pageNumbers ? { align: pageNumbers.align ?? 'center' } : null };
}

/** What the preview draws: for each page the items with their column range, the row on the page, and their text. Only the plan is read. */
export interface PreviewItem {
  id: string;
  kind: 'text' | 'image';
  c1: number;
  c2: number;
  localRow: number;
  rows: number;
  text: string;
}
export interface PreviewPage {
  number: number;
  rowsOnPage: number;
  dataRows: number;
  items: PreviewItem[];
  footer: string | null;
}

export function previewModel(plan: SPlan): PreviewPage[] {
  const titleRows = plan.titles ? plan.titles.to - plan.titles.from + 1 : 0;
  return plan.pages.map((p) => {
    const local = (r: number): number | null => {
      if (r >= p.firstRow && r <= p.lastRow) return p.number === 1 ? r : titleRows + (r - p.firstRow) + 1;
      if (p.number > 1 && plan.titles && r >= plan.titles.from && r <= plan.titles.to) return r - plan.titles.from + 1;
      return null;
    };
    const items: PreviewItem[] = [];
    for (const it of plan.items) {
      const l = local(it.r1);
      if (l === null) continue;
      items.push({ id: it.id, kind: it.kind, c1: it.c1, c2: it.c2, localRow: l, rows: it.r2 - it.r1 + 1, text: it.text });
    }
    const side = plan.footer?.align;
    return { number: p.number, rowsOnPage: p.lastRow - p.firstRow + 1 + (p.number > 1 ? titleRows : 0), dataRows: p.dataTo - p.dataFrom + 1 - (p.number === 1 ? 0 : 0), items, footer: side ? `${side}:Page ${p.number}/${plan.pages.length}` : null };
  });
}

/** One-pixel png, enough for ExcelJS. */
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/** Writes the plan with ExcelJS. The table cells hold the text `tbl:<row>:<column>`, so that the test can find them in the file. */
export async function writeSpike(layout: SLayout, plan: SPlan): Promise<Uint8Array> {
  const excel = await loadExcelJS();
  const wb = new excel.Workbook();
  const ws = wb.addWorksheet('Report');
  const img = wb.addImage({ base64: PNG, extension: 'png' });
  plan.columnWidths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  plan.rowHeights.forEach((h, i) => (ws.getRow(i + 1).height = h));
  for (const it of plan.items) {
    if (it.kind === 'image') {
      ws.addImage(img, { tl: { col: it.c1 - 1, row: it.r1 - 1 }, ext: { width: (it.c2 - it.c1 + 1) * 89, height: (it.r2 - it.r1 + 1) * 20 } });
      continue;
    }
    ws.getCell(it.r1, it.c1).value = it.text;
    if (it.c2 > it.c1 || it.r2 > it.r1) ws.mergeCells(it.r1, it.c1, it.r2, it.c2);
  }
  for (let c = 0; c < layout.tableCols; c++) ws.getCell(plan.tableHeaderRow, layout.tableCol + c).value = `tbl:h:${c}`;
  plan.pages.forEach((p) => {
    for (let r = p.dataFrom; r <= p.dataTo; r++) for (let c = 0; c < layout.tableCols; c++) ws.getCell(r, layout.tableCol + c).value = `tbl:${r}:${c}`;
  });
  const m = { normal: [0.7, 0.75, 0.3], narrow: [0.25, 0.75, 0.3], wide: [1, 1, 0.5] }[layout.margins];
  ws.pageSetup = {
    paperSize: { Letter: 1, A3: 8, A4: 9 }[layout.paper],
    orientation: layout.orientation,
    margins: { left: m[0]!, right: m[0]!, top: m[1]!, bottom: m[1]!, header: m[2]!, footer: m[2]! },
    fitToPage: false,
    scale: plan.scale,
    printArea: `A1:${String.fromCharCode(64 + plan.columnWidths.length)}${plan.lastRow}`,
    ...(plan.titles ? { printTitlesRow: `${plan.titles.from}:${plan.titles.to}` } : {}),
  };
  for (const r of plan.breaks) ws.getRow(r).addPageBreak();
  if (plan.footer) ws.headerFooter = { oddFooter: `&${{ left: 'L', center: 'C', right: 'R' }[plan.footer.align]}Page &P/&N` };
  return new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer);
}
