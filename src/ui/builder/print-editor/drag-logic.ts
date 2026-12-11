// The pure part of dragging and resizing an object (SPEC 22.1 item 4, 22.2). No React, no DOM. A pointer position is turned into a cell with the
// column edges of the sheet and the row step of the plan; the object moves by the difference of the cell of the pointer now and where it was grabbed.
import { MARGIN_POINTS, ROW_POINTS } from '../../../engine/output/print/pagination';
import { boxOf, cellAt, columnEdges, gridOf, guidesFor, minSize, moveBy, moveTable, nearestFreePlace, rectOf, resizeBy } from '../../../engine/output/print/canvas/grid';
import type { Grid, Guide, Handle } from '../../../engine/output/print/canvas/grid';
import { tableOf } from '../../../engine/output/print/canvas/place';
import type { CanvasObject, CanvasRange, PrintCanvas } from '../../../engine/output/print/canvas/types';
import type { Margins } from '../../../engine/output/print/settings';

export { gridOf };

/** Where the page is on the screen and how it is drawn, to turn a pointer position into points of the sheet. */
export interface PageGeometry {
  /** The left and top of the drawn page in CSS pixels. */
  left: number;
  top: number;
  /** The scale of the view (1 is the paper at 96 dpi) and the scale of the sheet in percent (the plan). */
  viewScale: number;
  planScale: number;
  margins: Margins;
}

/** The point of the sheet (points from its top left corner) under a pointer at (clientX, clientY). */
export function sheetPoint(g: PageGeometry, clientX: number, clientY: number): { x: number; y: number } {
  const k = (96 / 72) * g.viewScale * (g.planScale / 100);
  const m = MARGIN_POINTS[g.margins];
  return { x: (clientX - g.left) / ((96 / 72) * g.viewScale) / (g.planScale / 100) - m.side / (g.planScale / 100), y: (clientY - g.top) / k - m.topBottom / (g.planScale / 100) };
}

/** What a drag holds while it runs. */
export interface DragState {
  id: string;
  /** The handle that is held, or null for a move of the whole object. */
  handle: Handle | null;
  /** The object as it was when it was grabbed, and the cell of the pointer then. */
  start: CanvasObject;
  cell: { col: number; row: number };
}

export function rangeOf(o: CanvasObject): CanvasRange | null {
  if (o.kind === 'text' || o.kind === 'signatures') return { col: o.col, cols: o.cols, row: o.row, rows: o.rows };
  if (o.kind === 'image' || o.kind === 'table') return { col: o.col, cols: 1, row: o.row, rows: 1 };
  return null;
}

/** The grid of a layout: its columns, and the rows that the reader allows. */
export const gridFor = (columns: number): Grid => gridOf(columns);

/** The edges of the columns of the sheet in points, from the widths that the plan holds (in points). */
export const edgesOf = (widthsInPoints: readonly number[]): number[] => columnEdges(widthsInPoints);

export function startDrag(o: CanvasObject, handle: Handle | null, point: { x: number; y: number }, edges: readonly number[], grid: Grid): DragState {
  return { id: o.id, handle, start: o, cell: cellAt(point.x, point.y, edges, grid) };
}

/**
 * The range that an object has while it is dragged, from the point under the pointer now. The table moves up and down only, and is not resized.
 * An image moves by whole cells and is not resized here. Returns null for an object with no place (the page numbers).
 */
export function dragRange(d: DragState, point: { x: number; y: number }, edges: readonly number[], grid: Grid): CanvasRange | null {
  const base = rangeOf(d.start);
  if (!base) return null;
  const now = cellAt(point.x, point.y, edges, grid);
  const dCol = now.col - d.cell.col;
  const dRow = now.row - d.cell.row;
  if (d.start.kind === 'table') return { ...base, row: moveTable(base.row, dRow, grid) };
  if (d.handle !== null) {
    if (d.start.kind === 'image') return base;
    return resizeBy(base, d.handle, dCol, dRow, minSize(d.start), grid);
  }
  return moveBy(base, dCol, dRow, grid);
}

/** The canvas with an object put at a range (only the place changes). */
export function withRange(canvas: PrintCanvas, id: string, range: CanvasRange): PrintCanvas {
  return {
    objects: canvas.objects.map((o): CanvasObject => {
      if (o.id !== id) return o;
      if (o.kind === 'text' || o.kind === 'signatures') return { ...o, ...range };
      if (o.kind === 'image' || o.kind === 'table') return { ...o, col: range.col, row: range.row };
      return o;
    }),
  };
}

/** The place after a drop: the range itself when it is free, else the nearest free place (null when the grid has none, and the object stays). */
export function settle(canvas: PrintCanvas, id: string, want: CanvasRange, grid: Grid): PrintCanvas {
  const o = canvas.objects.find((x) => x.id === id);
  if (!o) return canvas;
  if (o.kind === 'table') return withRange(canvas, id, want);
  const place = nearestFreePlace(o, want, canvas.objects, grid, tableOf(canvas).row);
  return place ? withRange(canvas, id, place) : canvas;
}

/** The guides to show for the object at a range: against the other objects and the margins. */
export function guidesOf(canvas: PrintCanvas, id: string, range: CanvasRange, grid: Grid): Guide[] {
  const others = canvas.objects.flatMap((o) => {
    if (o.id === id) return [];
    const r = rangeOf(o);
    return r ? [{ id: o.id, range: r }] : [];
  });
  return guidesFor(range, others, grid);
}

/** The box of an object on the sheet in points, for the handles. */
export function handleBox(range: CanvasRange, edges: readonly number[]): { x: number; y: number; width: number; height: number } {
  return boxOf(range, edges);
}

export { ROW_POINTS, rectOf };
