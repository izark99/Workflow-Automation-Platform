// The writer of a sheet that has a canvas (SPEC 22.5), with ExcelJS: it writes the plan of `plan-canvas.ts` in full, every part of it explicitly (the width of
// every column, the height of every row, the scale as a number, a manual break after each page, the print titles), so that Excel decides nothing and the
// pages of the file are the pages that the preview draws. The images are anchored at a cell with an offset and have an exact size (SPEC 22.2 item 3). No React.
import type { Workbook, Worksheet } from 'exceljs';
import type { PrintLanguage } from '../language';
import { FONT_POINTS } from '../pagination';
import { PRINT_DATE_FORMAT } from '../plan';
import { resolvedTexts } from '../tokens';
import { BORDER_COLOR, HEADER_FILL, MARGIN_INCHES, NUMBER_FORMAT, PAPER_CODES, columnLetter, valueOf } from '../writer';
import type { PrintSheetInput } from '../writer';
import { planCanvas } from './plan-canvas';
import type { CanvasPlan } from './plan-canvas';

/** The footer of the pages from the page numbers objects: the part of the footer is the alignment. */
export function footerOf(plan: CanvasPlan): { oddFooter?: string; firstFooter?: string; differentFirst?: boolean } {
  const word = plan.language === 'vi' ? 'Trang' : 'Page';
  const part = (a: 'left' | 'center' | 'right'): string => `&${{ left: 'L', center: 'C', right: 'R' }[a]}${word} &P/&N`;
  const { every, first } = plan.footer;
  if (every === null && first === null) return {};
  if (first === null) return { oddFooter: part(every!) };
  return { differentFirst: true, firstFooter: part(first), oddFooter: every === null ? '' : part(every) };
}

function writeTable(ws: Worksheet, input: PrintSheetInput, plan: CanvasPlan): void {
  const numberLike = new Set(input.numberLikeText);
  const thin = { style: 'thin' as const, color: { argb: BORDER_COLOR } };
  const border = { top: thin, left: thin, bottom: thin, right: thin };
  const at = (i: number): number => plan.tableCol + i;
  const header = ws.getRow(plan.tableHeaderRow);
  input.table.columns.forEach((c, i) => {
    const cell = header.getCell(at(i));
    cell.value = c.name;
    cell.font = { bold: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
    cell.border = border;
    cell.alignment = { horizontal: c.type === 'number' ? 'right' : 'left', vertical: 'middle', wrapText: true };
  });
  for (const page of plan.pages) {
    for (let i = page.from; i < page.to; i++) {
      const row = ws.getRow(page.dataFirstRow + (i - page.from));
      const data = input.table.rows[i]!;
      input.table.columns.forEach((c, k) => {
        const cell = row.getCell(at(k));
        const value = valueOf(data[k] ?? null, c, numberLike);
        if (value !== null) cell.value = value;
        cell.border = border;
        if (value instanceof Date) cell.numFmt = PRINT_DATE_FORMAT;
        else if (typeof value === 'number') cell.numFmt = NUMBER_FORMAT;
        cell.alignment = { horizontal: typeof value === 'number' || value instanceof Date ? 'right' : 'left', vertical: 'top', wrapText: typeof value === 'string' };
      });
    }
  }
}

function writeItems(ws: Worksheet, plan: CanvasPlan): void {
  for (const it of plan.items) {
    if (it.kind !== 'text') continue;
    const cell = ws.getCell(it.r1, it.c1);
    cell.value = it.text === '' ? null : it.text;
    cell.font = { bold: it.bold, italic: it.italic, size: FONT_POINTS[it.size] };
    cell.alignment = { horizontal: it.align, vertical: it.part === 'text' ? 'top' : 'middle', wrapText: true };
    if (it.c2 > it.c1 || it.r2 > it.r1) ws.mergeCells(it.r1, it.c1, it.r2, it.c2);
  }
}

/** The cell (0-based) and the pixels into it where a point `offset` pixels from the top left of cell `index` falls, from the sizes of the cells in pixels. */
export function anchorAt(index: number, offset: number, sizes: readonly number[], fallback: number): { cell: number; into: number } {
  let at = index;
  let left = offset;
  for (;;) {
    const size = sizes[at] ?? fallback;
    if (left < size) return { cell: at, into: left };
    left -= size;
    at += 1;
  }
}

const EMU_PER_PIXEL = 9525;

/** The pixels of a column of `chars` characters, and of a row of `points` points (96 dpi). */
export const columnPixels = (chars: number): number => chars * 7 + 5;
export const rowPixels = (points: number): number => (points * 96) / 72;

/** Writes the images: one anchor for each item, so a copy of an image in the foot of each page has its own. The size and the offset are exact. */
function writeImages(wb: Workbook, ws: Worksheet, plan: CanvasPlan): void {
  const ids = new Map<string, number>();
  const widths = plan.columnWidths.map(columnPixels);
  const heights = plan.rowHeights.map(rowPixels);
  for (const it of plan.items) {
    if (it.kind !== 'image' || !it.image) continue;
    const object = plan.objects.find((o) => o.id === it.objectId);
    if (!object || object.kind !== 'image') continue;
    let id = ids.get(object.id);
    if (id === undefined) {
      id = wb.addImage({ base64: object.data, extension: object.type === 'image/png' ? 'png' : 'jpeg' });
      ids.set(object.id, id);
    }
    const x = anchorAt(it.c1 - 1, it.image.offsetX, widths, columnPixels(12));
    const y = anchorAt(it.r1 - 1, it.image.offsetY, heights, 20);
    // The offset is written in EMU as it is, not as a fraction of a column (ExcelJS would measure the column by its own rule).
    const tl = { col: x.cell, row: y.cell, nativeCol: x.cell, nativeRow: y.cell, nativeColOff: Math.round(x.into * EMU_PER_PIXEL), nativeRowOff: Math.round(y.into * EMU_PER_PIXEL) };
    ws.addImage(id, { tl: tl as unknown as { col: number; row: number }, ext: { width: it.image.width, height: it.image.height }, editAs: 'oneCell' });
  }
}

/** Plans and writes one sheet with a canvas. Returns the plan that was written. */
export function addCanvasSheet(wb: Workbook, input: PrintSheetInput, language: PrintLanguage): CanvasPlan {
  const ws = wb.addWorksheet(input.name);
  const print = resolvedTexts(input.print, input.tokens);
  const plan = planCanvas({ columns: input.table.columns, rows: input.table.rows, numberLikeText: input.numberLikeText, print, language });
  plan.columnWidths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  plan.rowHeights.forEach((h, i) => (ws.getRow(i + 1).height = h));
  writeTable(ws, input, plan);
  writeItems(ws, plan);
  writeImages(wb, ws, plan);

  const m = MARGIN_INCHES[print.margins];
  ws.pageSetup = {
    paperSize: PAPER_CODES[print.paper],
    orientation: print.orientation,
    margins: { left: m.side, right: m.side, top: m.topBottom, bottom: m.topBottom, header: m.headerFooter, footer: m.headerFooter },
    // A number, not "fit to one page wide": the plan chose it (D191).
    fitToPage: false,
    scale: plan.scale,
    showGridLines: false,
    horizontalCentered: false,
    printArea: `A1:${columnLetter(plan.columnWidths.length)}${plan.lastRow}`,
    ...(plan.titles ? { printTitlesRow: `${plan.titles.from}:${plan.titles.to}` } : {}),
  };
  ws.views = [{ showGridLines: false }];
  for (const r of plan.breaks) ws.getRow(r).addPageBreak();
  const footer = footerOf(plan);
  if (footer.oddFooter !== undefined || footer.firstFooter !== undefined) ws.headerFooter = footer;
  return plan;
}
