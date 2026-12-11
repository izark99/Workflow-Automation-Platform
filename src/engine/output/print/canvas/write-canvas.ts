// The writer of a sheet that has a canvas (SPEC 22.5), with ExcelJS: it writes the plan of `plan-canvas.ts` in full, every part of it explicitly (the width of
// every column, the height of every row, the scale as a number, a manual break after each page, the print titles), so that Excel decides nothing and the
// pages of the file are the pages that the preview draws. Images are written by T15.6. No React.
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

/** Plans and writes one sheet with a canvas. Returns the plan that was written. */
export function addCanvasSheet(wb: Workbook, input: PrintSheetInput, language: PrintLanguage): CanvasPlan {
  const ws = wb.addWorksheet(input.name);
  const print = resolvedTexts(input.print, input.tokens);
  const plan = planCanvas({ columns: input.table.columns, rows: input.table.rows, numberLikeText: input.numberLikeText, print, language });
  plan.columnWidths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  plan.rowHeights.forEach((h, i) => (ws.getRow(i + 1).height = h));
  writeTable(ws, input, plan);
  writeItems(ws, plan);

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
