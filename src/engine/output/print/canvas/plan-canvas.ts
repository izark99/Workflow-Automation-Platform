// The plan of a printed sheet that has a canvas (SPEC 22.4 and 22.5): where each object, the table and the pages are, row by row. The writer writes this plan into
// the file and the preview draws it, so they cannot disagree (D141). It follows D189: the objects above the table with the mode Every page are the print title
// rows, the objects below the table are the foot of each page (copies of rows before each break), the objects that follow the table are written under its last
// row, and the foot of the last page is pushed down by filler rows. A layout without a canvas never comes here: it is planned by `planPrint` (plan.ts).
// No React, no ExcelJS.
import type { Cell, Column } from '../../../types';
import { FONT_POINTS, LINE_POINTS, ROW_POINTS, columnPoints, printableArea } from '../pagination';
import type { PrintLanguage } from '../language';
import { COLUMN_AIR, MIN_SCALE, PAGE_SAFETY_POINTS, footerText, room, rowPoints, signerGroups, textColumnWidths, wrapsText, EXTRA_COLUMN_WIDTH, MIN_COLUMN_WIDTH } from '../plan';
import type { PrintSettings } from '../settings';
import { columnRoomPx, wrapLines } from '../text-measure';
import type { Align, LineSize } from '../settings';
import { placeObjects, tableOf } from './place';
import type { CanvasWarning } from './place';
import type { CanvasImage, CanvasObject, CanvasSignatures, CanvasText } from './types';

/** The most that Excel allows for the height of a row, with a little air, in points. */
export const MAX_FILLER_POINTS = 400;

export interface CanvasPlanInput {
  columns: readonly Column[];
  rows: readonly (readonly Cell[])[];
  numberLikeText: readonly string[];
  /** The layout with its tokens replaced. `print.canvas` must be set. */
  print: PrintSettings;
  language?: PrintLanguage;
}

/** One thing written on the sheet: the cells of a text, a part of the signatures, a page number as text, or the anchor of an image. */
export interface CanvasItem {
  /** The id of the object that it comes from; the copies of an object in the foot of each page have the same id. */
  objectId: string;
  kind: 'text' | 'image';
  part: 'text' | 'title' | 'line' | 'name' | 'pageNumber';
  /** Columns and rows of the cells (1-based, inclusive). For an image, the cell of its anchor. */
  c1: number;
  c2: number;
  r1: number;
  r2: number;
  text: string;
  lines: string[];
  align: Align;
  bold: boolean;
  italic: boolean;
  size: LineSize;
  /** The page of the file that holds its rows. */
  page: number;
  image?: { offsetX: number; offsetY: number; width: number; height: number; type: CanvasImage['type']; alt: string };
}

export interface CanvasPage {
  number: number;
  firstRow: number;
  lastRow: number;
  /** The rows of the table on this page: data rows `from` to `to` (excluded), written from `dataFirstRow` of the sheet. */
  from: number;
  to: number;
  dataFirstRow: number;
}

export interface CanvasPlan {
  warnings: CanvasWarning[];
  /** The objects as they are placed (after the moves of the warnings). */
  objects: CanvasObject[];
  columnWidths: number[];
  tableCol: number;
  tableColumns: number;
  scale: number;
  page: { width: number; height: number };
  printable: { width: number; height: number };
  /** Points that a page holds, as the plan counts them. */
  capacity: number;
  language: PrintLanguage;
  tableHeaderLines: string[][];
  tableHeaderHeight: number;
  /** The height of each data row in points. */
  dataRowHeights: number[];
  /** The rows that Excel repeats after the first page, or null. */
  titles: { from: number; to: number } | null;
  /** The height of every row of the sheet in points, index 0 is row 1. */
  rowHeights: number[];
  items: CanvasItem[];
  pages: CanvasPage[];
  /** The rows after which the sheet has a manual page break. */
  breaks: number[];
  tableHeaderRow: number;
  lastRow: number;
  /** The footer of the file: the alignment of the page numbers of mode Every page, and of mode First page (a footer of the first page). */
  footer: { every: Align | null; first: Align | null };
}

const isGrid = (o: CanvasObject): o is CanvasText | CanvasSignatures => o.kind === 'text' || o.kind === 'signatures';

/** How many rows of the sheet an object holds. An image holds the rows that its size and offset reach. */
export function rowsHeld(o: CanvasObject): number {
  if (o.kind === 'image') return Math.max(1, Math.ceil(((o.offsetY + o.height) * 0.75) / ROW_POINTS));
  if (o.kind === 'text' || o.kind === 'signatures') return o.rows;
  return 1;
}

interface Piece {
  /** Rows of the piece relative to the first row of the object. */
  r1: number;
  r2: number;
  item: Omit<CanvasItem, 'page' | 'r1' | 'r2'>;
}

/** The pieces of an object and the height of each of its rows, from the widths of the columns. */
function shape(o: CanvasObject, widths: readonly number[]): { pieces: Piece[]; heights: number[] } {
  const n = rowsHeld(o);
  const heights = Array.from({ length: n }, () => ROW_POINTS);
  const blank = { lines: [] as string[], align: 'left' as Align, bold: false, italic: false, size: 'normal' as LineSize, text: '', part: 'text' as const };
  if (o.kind === 'text') {
    const lines = wrapLines(o.text, room(widths, o.col - 1, o.col - 1 + o.cols), FONT_POINTS[o.size], o.bold);
    const need = Math.max(1, lines.length) * LINE_POINTS[o.size];
    heights[0] = Math.max(ROW_POINTS, ROW_POINTS + need - n * ROW_POINTS);
    return { heights, pieces: [{ r1: 0, r2: n - 1, item: { ...blank, objectId: o.id, kind: 'text', c1: o.col, c2: o.col + o.cols - 1, text: o.text, lines, align: o.align, bold: o.bold, size: o.size } }] };
  }
  if (o.kind === 'signatures') {
    const groups = signerGroups(o.cols, o.signers.length);
    const hasName = o.signers.some((s) => s.name.trim() !== '');
    const wrapped = o.signers.map((s, i) => {
      const g = groups[i]!;
      const w = room(widths, o.col - 1 + g.from - 1, o.col - 1 + g.to);
      return { title: wrapLines(s.title, w, 11, true), line: wrapLines(s.line, w, 11, false), name: wrapLines(s.name, w, 11, true), g };
    });
    heights[0] = rowPoints(Math.max(...wrapped.map((w) => w.title.length)));
    heights[1] = rowPoints(Math.max(...wrapped.map((w) => w.line.length)));
    if (hasName) heights[n - 1] = rowPoints(Math.max(...wrapped.map((w) => w.name.length)));
    const pieces: Piece[] = [];
    o.signers.forEach((s, i) => {
      const w = wrapped[i]!;
      const c1 = o.col - 1 + w.g.from;
      const c2 = o.col - 1 + w.g.to;
      const common = { objectId: o.id, kind: 'text' as const, c1, c2, align: 'center' as Align, size: 'normal' as LineSize };
      pieces.push({ r1: 0, r2: 0, item: { ...common, part: 'title', text: s.title, lines: w.title, bold: true, italic: false } });
      pieces.push({ r1: 1, r2: 1, item: { ...common, part: 'line', text: s.line, lines: w.line, bold: false, italic: true } });
      if (hasName) pieces.push({ r1: n - 1, r2: n - 1, item: { ...common, part: 'name', text: s.name, lines: w.name, bold: true, italic: false } });
    });
    return { heights, pieces };
  }
  if (o.kind === 'image') {
    return { heights, pieces: [{ r1: 0, r2: n - 1, item: { ...blank, objectId: o.id, kind: 'image', c1: o.col, c2: o.col, text: o.alt, image: { offsetX: o.offsetX, offsetY: o.offsetY, width: o.width, height: o.height, type: o.type, alt: o.alt } } }] };
  }
  return { heights, pieces: [] };
}

/** A stack of objects as rows: the objects that apply to a page, from their template rows with the gaps between them kept. */
interface Stack {
  heights: number[];
  height: number;
  place: { o: CanvasObject; offset: number }[];
}

function stackOf(objs: readonly CanvasObject[], after: number, widths: readonly number[]): Stack {
  const placeable = objs.filter((o): o is CanvasObject & { row: number } => 'row' in o);
  const runs: { from: number; to: number }[] = [];
  for (const o of [...placeable].sort((a, b) => a.row - b.row)) {
    const to = o.row + rowsHeld(o) - 1;
    const last = runs[runs.length - 1];
    if (last && o.row <= last.to + 1) last.to = Math.max(last.to, to);
    else runs.push({ from: o.row, to });
  }
  const starts: { from: number; to: number; base: number }[] = [];
  let used = 0;
  let end = after;
  for (const r of runs) {
    used += Math.max(0, r.from - end - 1);
    starts.push({ ...r, base: used });
    used += r.to - r.from + 1;
    end = r.to;
  }
  const heights = Array.from({ length: used }, () => ROW_POINTS);
  const place = placeable.map((o) => {
    const run = starts.find((s) => o.row >= s.from && o.row <= s.to)!;
    const offset = run.base + (o.row - run.from);
    shape(o, widths).heights.forEach((h, k) => {
      if (offset + k < heights.length) heights[offset + k] = Math.max(heights[offset + k]!, h);
    });
    return { o, offset };
  });
  return { heights, height: heights.reduce((s, h) => s + h, 0), place };
}

/** Plans a sheet that has a canvas. The same input always gives the same plan. */
export function planCanvas(input: CanvasPlanInput): CanvasPlan {
  const { print } = input;
  const language = input.language ?? 'vi';
  const { objects, warnings } = placeObjects(print.canvas!);
  const table = tableOf({ objects });
  const T = table.row;
  const numberLike = new Set(input.numberLikeText);
  const tableColumns = Math.max(1, input.columns.length);

  // The columns: those of the table by its data, the others of 12 characters. A canvas layout is always fitted to the width of the paper (D191).
  const tableWidths = textColumnWidths({ ...input, print });
  const gridObjects = objects.filter(isGrid);
  const lastColumn = Math.max(table.col + tableColumns - 1, ...gridObjects.map((o) => o.col + o.cols - 1), ...objects.filter((o): o is CanvasImage => o.kind === 'image').map((o) => o.col));
  const widths = Array.from({ length: lastColumn }, (_, i) => {
    const k = i - (table.col - 1);
    return k >= 0 && k < tableColumns ? tableWidths[k]! : EXTRA_COLUMN_WIDTH;
  });
  if (input.columns.length === 0) widths[table.col - 1] = MIN_COLUMN_WIDTH;
  const area = printableArea({ paper: print.paper, orientation: print.orientation, margins: print.margins, fitWidth: true });
  const sheetWidthPts = widths.reduce((s, w) => s + columnPoints(w), 0) * COLUMN_AIR;
  const scale = Math.min(100, Math.max(MIN_SCALE, Math.floor((100 * area.width) / sheetWidthPts)));
  const capacity = Math.floor((area.height * 100) / scale) - PAGE_SAFETY_POINTS;

  // The table: the header row and the height of each row.
  const tableHeaderLines = input.columns.map((c, i) => wrapLines(c.name, columnRoomPx(widths[table.col - 1 + i]!), 11, true));
  const tableHeaderHeight = rowPoints(Math.max(1, ...tableHeaderLines.map((l) => l.length)));
  const dataRowHeights = input.rows.map((row) => {
    let lines = 1;
    for (let i = 0; i < input.columns.length; i++) {
      const c = input.columns[i]!;
      const v = row[i] ?? null;
      if (!wrapsText(v, c, numberLike)) continue;
      const text = String(v);
      const r = columnRoomPx(widths[table.col - 1 + i]!);
      if (!text.includes('\n') && wrapLines(text, r).length === 1) continue;
      lines = Math.max(lines, wrapLines(text, r).length);
    }
    return rowPoints(lines);
  });

  // The objects by where they go: above the table (first page, or every page as the print titles), below it (the foot, or following the table).
  const grid = objects.filter((o): o is CanvasText | CanvasSignatures | CanvasImage => o.kind === 'text' || o.kind === 'signatures' || o.kind === 'image');
  const top = grid.filter((o) => o.row < T);
  const bottom = grid.filter((o) => o.row > T);
  const pageNumbers = objects.filter((o) => o.kind === 'pageNumbers');
  const footerOf = (mode: string): Align | null => {
    const p = pageNumbers.find((o) => o.kind === 'pageNumbers' && o.mode === mode);
    return p && p.kind === 'pageNumbers' ? p.align : null;
  };
  const footer = { every: footerOf('every'), first: footerOf('first') };
  // A page number of mode Last page or Follows the table is a text at the foot of the last page: "Page n/N" with the page that it is on.
  const literal = pageNumbers.filter((o) => o.kind === 'pageNumbers' && (o.mode === 'last' || o.mode === 'follows'));

  const topShapes = top.map((o) => ({ o, ...shape(o, widths) }));
  const topHeights = Array.from({ length: Math.max(0, T - 1) }, () => ROW_POINTS);
for (const s of topShapes) {
    s.heights.forEach((h, k) => {
      const r = s.o.row - 1 + k;
      if (r < topHeights.length) topHeights[r] = Math.max(topHeights[r]!, h);
    });
  }
  const bandTop = Math.min(Infinity, ...top.filter((o) => o.mode === 'every').map((o) => o.row));
  const titles = Number.isFinite(bandTop) ? { from: bandTop, to: table.repeatHeader ? T : T - 1 } : table.repeatHeader ? { from: T, to: T } : null;
  const titlesH = titles ? Array.from({ length: titles.to - titles.from + 1 }, (_, k) => (titles.from + k === T ? tableHeaderHeight : topHeights[titles.from + k - 1]!)).reduce((a, b) => a + b, 0) : 0;
  const used1 = topHeights.reduce((a, b) => a + b, 0) + tableHeaderHeight;

  const follows = bottom.filter((o) => o.mode === 'follows');
  const foot = (page: number, isLast: boolean): Stack => stackOf(bottom.filter((o) => o.mode === 'every' || (o.mode === 'first' && page === 1) || (o.mode === 'last' && isLast)), T, widths);
  const footNotLast = (page: number): number => foot(page, false).height;
  const followStack = stackOf(follows, T, widths);
  // On a page of its own the objects that follow the table start at the top of the page: the gap under the table is not there (as the block of Phase 9).
  const ownPageStack = stackOf(follows, Math.min(Infinity, ...follows.map((o) => o.row)) - 1, widths);
  const literalH = literal.length > 0 ? ROW_POINTS : 0;
  const used0 = (page: number): number => (page === 1 ? used1 : titlesH);

  // The rows of the table onto pages.
  const splits: { from: number; to: number }[] = [];
  let from = 0;
  let page = 1;
  let used = used0(1);
  const footCache = new Map<number, number>();
  const footH = (p: number): number => footCache.get(p) ?? (footCache.set(p, footNotLast(p)), footCache.get(p)!);
  dataRowHeights.forEach((h, i) => {
    if (used + h > capacity - footH(page) && i > from) {
      splits.push({ from, to: i });
      from = i;
      page += 1;
      used = used0(page);
    }
    used += h;
  });
  splits.push({ from, to: dataRowHeights.length });
  // What follows the table and the objects of the last page go on the last page when they fit; if not, on a page of their own.
  const lastExtra = (p: number): number => foot(p, true).height - footH(p) + literalH;
  if (used + followStack.height + lastExtra(page) > capacity - footH(page)) {
    page += 1;
    used = used0(page);
    splits.push({ from: dataRowHeights.length, to: dataRowHeights.length });
    if (used + ownPageStack.height + foot(page, true).height + literalH > capacity) warnings.push({ id: follows[0]?.id ?? '', code: 'tooTall' });
  }

  // The rows of the sheet, page by page.
  const rowHeights: number[] = [];
  const items: CanvasItem[] = [];
  const pages: CanvasPage[] = [];
  const emit = (o: CanvasObject, firstRow: number, pageNo: number): void => {
    for (const piece of shape(o, widths).pieces) items.push({ ...piece.item, r1: firstRow + piece.r1, r2: firstRow + piece.r2, page: pageNo });
  };
  const writeStack = (s: Stack, pageNo: number): void => {
    const start = rowHeights.length + 1;
    rowHeights.push(...s.heights);
    for (const { o, offset } of s.place) emit(o, start + offset, pageNo);
  };
  rowHeights.push(...topHeights);
  for (const o of top) emit(o, o.row, 1);
  rowHeights.push(tableHeaderHeight);
  const tableHeaderRow = T;
  splits.forEach((s, k) => {
    const n = k + 1;
    const isLast = n === splits.length;
    const firstRow = n === 1 ? 1 : rowHeights.length + 1;
    const dataFirstRow = rowHeights.length + 1;
    for (let i = s.from; i < s.to; i++) rowHeights.push(dataRowHeights[i]!);
    let usedHere = used0(n) + dataRowHeights.slice(s.from, s.to).reduce((a, b) => a + b, 0);
    if (isLast) {
      const followsHere = s.from === s.to && n > 1 ? ownPageStack : followStack;
      if (followsHere.heights.length > 0) {
        writeStack(followsHere, n);
        usedHere += followsHere.height;
      }
      const f = foot(n, true);
      // The foot is pushed to the bottom of the page by filler rows; a page with no foot has no filler.
      let filler = f.heights.length > 0 || literal.length > 0 ? capacity - usedHere - f.height - literalH : 0;
      while (filler >= 1) {
        const h = Math.min(MAX_FILLER_POINTS, filler);
        rowHeights.push(h);
        filler -= h;
      }
      writeStack(f, n);
      for (const o of literal) {
        if (o.kind !== 'pageNumbers') continue;
        const text = footerText(language, n, splits.length);
        rowHeights.push(ROW_POINTS);
        items.push({ objectId: o.id, kind: 'text', part: 'pageNumber', c1: 1, c2: widths.length, r1: rowHeights.length, r2: rowHeights.length, text, lines: [text], align: o.align, bold: false, italic: false, size: 'normal', page: n });
      }
    } else writeStack(foot(n, false), n);
    pages.push({ number: n, firstRow, lastRow: rowHeights.length, from: s.from, to: s.to, dataFirstRow });
  });
  const breaks = pages.slice(0, -1).map((p) => p.lastRow);
  return {
    warnings,
    objects,
    columnWidths: widths,
    tableCol: table.col,
    tableColumns,
    scale,
    page: area.page,
    printable: { width: area.width, height: area.height },
    capacity,
    language,
    tableHeaderLines,
    tableHeaderHeight,
    dataRowHeights,
    titles,
    rowHeights,
    items,
    pages,
    breaks,
    tableHeaderRow,
    lastRow: rowHeights.length,
    footer,
  };
}

/** What the preview draws on one page: the items with their row on the page (the print titles come first on a page after the first), and the footer text. */
export interface PagePreview {
  number: number;
  items: (CanvasItem & { localRow: number })[];
  /** The footer of the page: "Page 2/5", or null. */
  footer: { align: Align; text: string } | null;
}

export function previewPages(plan: CanvasPlan): PagePreview[] {
  const titleRows = plan.titles ? plan.titles.to - plan.titles.from + 1 : 0;
  // The items by first row, so that a page reads only the items of its own rows (a report of 20,000 rows has thousands of pages).
  const byRow = plan.items.map((item, index) => ({ item, index })).sort((a, b) => a.item.r1 - b.item.r1 || a.index - b.index);
  const firstAt = (row: number): number => {
    let lo = 0;
    let hi = byRow.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (byRow[mid]!.item.r1 < row) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  return plan.pages.map((p) => {
    const local = (r: number): number | null => {
      if (r >= p.firstRow && r <= p.lastRow) return p.number === 1 ? r : titleRows + (r - p.firstRow) + 1;
      if (p.number > 1 && plan.titles && r >= plan.titles.from && r <= plan.titles.to) return r - plan.titles.from + 1;
      return null;
    };
    const found: { index: number; item: PagePreview['items'][number] }[] = [];
    const scan = (from: number, to: number): void => {
      for (let k = firstAt(from); k < byRow.length && byRow[k]!.item.r1 <= to; k++) {
        const { item, index } = byRow[k]!;
        const l = local(item.r1);
        if (l !== null) found.push({ index, item: { ...item, localRow: l } });
      }
    };
    scan(p.firstRow, p.lastRow);
    if (p.number > 1 && plan.titles && (plan.titles.to < p.firstRow || plan.titles.from > p.lastRow)) scan(plan.titles.from, plan.titles.to);
    found.sort((a, b) => a.index - b.index);
    const items = found.map((f) => f.item);
    const side = p.number === 1 && plan.footer.first ? plan.footer.first : plan.footer.every;
    return { number: p.number, items, footer: side ? { align: side, text: footerText(plan.language, p.number, plan.pages.length) } : null };
  });
}
