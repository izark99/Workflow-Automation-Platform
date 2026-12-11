// The pure part of the print layout editor (SPEC 22.1). No React, no DOM. It turns the settings of a sheet into what the popup draws: the canvas
// (the stored one, or the objects of a Phase 9 layout), the sample table, and the plan that the file is written from.
import { checkCanvas } from '../../../engine/output/print/canvas/check';
import { canvasFromPhase9 } from '../../../engine/output/print/canvas/convert';
import { planCanvas, previewPages } from '../../../engine/output/print/canvas/plan-canvas';
import type { CanvasPlan, PagePreview } from '../../../engine/output/print/canvas/plan-canvas';
import type { CanvasObject, PrintCanvas } from '../../../engine/output/print/canvas/types';
import type { PrintLanguage } from '../../../engine/output/print/language';
import type { PrintSettings } from '../../../engine/output/print/settings';
import { resolvedTexts } from '../../../engine/output/print/tokens';
import type { TokenContext } from '../../../engine/output/print/tokens';
import type { Cell, Column } from '../../../engine/types';

/** The rows of the sample table when the flow has not run (SPEC 22.1 item 2). */
export const SAMPLE_ROW_COUNT = 3;

export interface SampleTable {
  columns: Column[];
  rows: Cell[][];
}

/** The columns of the sheet as text columns, and a few rows that say "sample" in the language of the app, or the real rows when there are some. */
export function sampleTable(names: readonly string[], sampleWord: string, real?: { columns: Column[]; rows: Cell[][] } | null): SampleTable {
  if (real && real.columns.length > 0) return real;
  const columns: Column[] = (names.length > 0 ? names : ['A']).map((name) => ({ name, type: 'text' }));
  const rows = Array.from({ length: SAMPLE_ROW_COUNT }, (_, i) => columns.map((): Cell => `${sampleWord} ${i + 1}`));
  return { columns, rows };
}

export interface EditorCanvas {
  canvas: PrintCanvas;
  /** True when the layout is a layout of Phase 9 that the editor opened as objects (it becomes a canvas layout when the person applies). */
  converted: boolean;
  /** The reasons the stored canvas could not be read; empty when it was read or when there was none. */
  problems: string[];
}

/** The objects that the editor opens: the stored canvas, or the conversion of the Phase 9 layout (SPEC 22.3). */
export function openCanvas(stored: unknown, print: PrintSettings, tableColumns: number): EditorCanvas {
  if (stored !== undefined && stored !== null) {
    const checked = checkCanvas(stored);
    if (checked.canvas) return { canvas: checked.canvas, converted: false, problems: [] };
    return { canvas: canvasFromPhase9(print, tableColumns), converted: true, problems: checked.problems.map((p) => `${p.path}: ${p.message}`) };
  }
  return { canvas: canvasFromPhase9(print, tableColumns), converted: true, problems: [] };
}

export interface EditorPlan {
  plan: CanvasPlan;
  pages: PagePreview[];
  table: SampleTable;
}

export interface EditorPlanInput {
  print: PrintSettings;
  canvas: PrintCanvas;
  table: SampleTable;
  tokens: Omit<TokenContext, 'rows'>;
  language: PrintLanguage;
}

/** The plan of the page, with the tokens of the texts replaced, as the file is written (D141). */
export function editorPlan({ print, canvas, table, tokens, language }: EditorPlanInput): EditorPlan {
  const resolved = resolvedTexts({ ...print, canvas }, { ...tokens, rows: table.rows.length });
  const plan = planCanvas({ columns: table.columns, rows: table.rows, numberLikeText: [], print: resolved, language });
  return { plan, pages: previewPages(plan), table };
}

/** The pages that the popup draws: the first page alone, or every page of the plan (SPEC 22.4 item 3). */
export function pagesToShow(pages: readonly PagePreview[], showAll: boolean): PagePreview[] {
  if (showAll) return [...pages];
  return pages.length > 0 ? [pages[0]!] : [];
}

/** The rows of the sheet that a page shows, top to bottom: the print title rows first on a page after the first, then the rows of the page. */
export function pageRows(plan: CanvasPlan, pageNumber: number): number[] {
  const page = plan.pages[pageNumber - 1];
  if (!page) return [];
  const rows: number[] = [];
  if (pageNumber > 1 && plan.titles) for (let r = plan.titles.from; r <= plan.titles.to; r++) rows.push(r);
  for (let r = page.firstRow; r <= page.lastRow; r++) rows.push(r);
  return rows;
}

/** The place of an object on the grid, for its name ("Text box, columns B to F, row 3"). The page numbers have none: they are the footer. */
export interface ObjectPlace {
  c1: number;
  c2: number;
  r1: number;
  r2: number;
}
export function objectPlace(o: CanvasObject, tableColumns: number): ObjectPlace | null {
  if (o.kind === 'text' || o.kind === 'signatures') return { c1: o.col, c2: o.col + o.cols - 1, r1: o.row, r2: o.row + o.rows - 1 };
  if (o.kind === 'table') return { c1: o.col, c2: o.col + Math.max(1, tableColumns) - 1, r1: o.row, r2: o.row };
  if (o.kind === 'image') return { c1: o.col, c2: o.col, r1: o.row, r2: o.row };
  return null;
}

/** The letters of a column number: 1 is A, 27 is AA, as the sheet names them. */
export function columnLetter(n: number): string {
  let s = '';
  for (let k = n; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + ((k - 1) % 26)) + s;
  return s;
}
