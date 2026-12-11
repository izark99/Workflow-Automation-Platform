// The grid of the sheet and the snapping of the editor (SPEC 22.2 items 1 and 5, D179): pure functions on cells. The columns are those of the layout, a row is
// one step of the plan (`ROW_POINTS`). An object has a column range and a row range and always sits on whole cells. No React, no ExcelJS.
import { ROW_POINTS } from '../pagination';
import { CANVAS_LIMITS } from './types';
import type { CanvasObject, CanvasRange } from './types';

/** The part of the sheet that an object may be on: columns 1 to `columns`, rows 1 to `rows`. */
export interface Grid {
  columns: number;
  rows: number;
}

/** The rectangle of cells of an object, 1-based and inclusive. */
export interface Rect {
  c1: number;
  c2: number;
  r1: number;
  r2: number;
}

export const gridOf = (columns: number, rows: number = CANVAS_LIMITS.rows): Grid => ({ columns: Math.min(CANVAS_LIMITS.columns, Math.max(1, columns)), rows: Math.min(CANVAS_LIMITS.rows, Math.max(1, rows)) });

export const rectOf = (r: CanvasRange): Rect => ({ c1: r.col, c2: r.col + r.cols - 1, r1: r.row, r2: r.row + r.rows - 1 });

/** The cells that an object holds for the rule "two objects may not hold the same cell": a text box and the signatures. Others hold none. */
export function cellsOf(o: CanvasObject): Rect | null {
  return o.kind === 'text' || o.kind === 'signatures' ? rectOf(o) : null;
}

const overlap = (a: Rect, b: Rect): boolean => a.c1 <= b.c2 && b.c1 <= a.c2 && a.r1 <= b.r2 && b.r1 <= a.r2;

/** The width of each column in points, to the x of each column edge: `edges[0]` is 0 and `edges[n]` is the width of the sheet. */
export function columnEdges(widthsInPoints: readonly number[]): number[] {
  const edges = [0];
  for (const w of widthsInPoints) edges.push(edges[edges.length - 1]! + w);
  return edges;
}

/** The cell under a point of the page (points from the top left of the print area). A point outside the grid snaps to the nearest cell. */
export function cellAt(x: number, y: number, edges: readonly number[], grid: Grid): { col: number; row: number } {
  let col = 1;
  for (let i = 0; i + 1 < edges.length; i++) if (x >= edges[i]!) col = i + 1;
  const row = Math.floor(y / ROW_POINTS) + 1;
  return { col: Math.min(grid.columns, Math.max(1, col)), row: Math.min(grid.rows, Math.max(1, row)) };
}

/** The place of a range on the page in points: the box that the preview draws and the handles sit on. */
export function boxOf(r: CanvasRange, edges: readonly number[]): { x: number; y: number; width: number; height: number } {
  const last = Math.min(edges.length - 1, r.col - 1 + r.cols);
  const x = edges[Math.min(edges.length - 1, r.col - 1)] ?? 0;
  return { x, y: (r.row - 1) * ROW_POINTS, width: (edges[last] ?? x) - x, height: r.rows * ROW_POINTS };
}

/** The smallest size of an object: a text box one cell, the signatures a column for each signer and the rows of the block (D189 item 6). */
export function minSize(o: CanvasObject): { cols: number; rows: number } {
  if (o.kind === 'signatures') return { cols: o.signers.length, rows: 2 + 4 + (o.signers.some((s) => s.name.trim() !== '') ? 1 : 0) };
  return { cols: 1, rows: 1 };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Moves a range by whole cells and keeps it inside the grid. */
export function moveBy(r: CanvasRange, dCol: number, dRow: number, grid: Grid): CanvasRange {
  return { ...r, col: clamp(r.col + dCol, 1, grid.columns - r.cols + 1), row: clamp(r.row + dRow, 1, grid.rows - r.rows + 1) };
}

/** The table moves up and down only (SPEC 22.2 item 2). */
export function moveTable(row: number, dRow: number, grid: Grid): number {
  return clamp(row + dRow, 1, grid.rows);
}

export const HANDLES = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const;
export type Handle = (typeof HANDLES)[number];

/**
 * Resizes a range by dragging a handle by whole cells. The opposite edge stays where it is; the size never goes below `min`, and the range stays inside
 * the grid. A handle that holds the north or the west moves the top or the left edge.
 */
export function resizeBy(r: CanvasRange, handle: Handle, dCol: number, dRow: number, min: { cols: number; rows: number }, grid: Grid): CanvasRange {
  let c1 = r.col;
  let c2 = r.col + r.cols - 1;
  let r1 = r.row;
  let r2 = r.row + r.rows - 1;
  if (handle.includes('w')) c1 = clamp(c1 + dCol, 1, c2 - min.cols + 1);
  if (handle.includes('e')) c2 = clamp(c2 + dCol, c1 + min.cols - 1, grid.columns);
  if (handle.includes('n')) r1 = clamp(r1 + dRow, 1, r2 - min.rows + 1);
  if (handle.includes('s')) r2 = clamp(r2 + dRow, r1 + min.rows - 1, grid.rows);
  return { col: c1, cols: c2 - c1 + 1, row: r1, rows: r2 - r1 + 1 };
}

/** The step of an arrow key: one cell, ten with Shift. */
export function arrowStep(key: string, shift: boolean): { dCol: number; dRow: number } | null {
  const n = shift ? 10 : 1;
  switch (key) {
    case 'ArrowLeft':
      return { dCol: -n, dRow: 0 };
    case 'ArrowRight':
      return { dCol: n, dRow: 0 };
    case 'ArrowUp':
      return { dCol: 0, dRow: -n };
    case 'ArrowDown':
      return { dCol: 0, dRow: n };
    default:
      return null;
  }
}

/** True when a range may be where it is: inside the grid, not on the first row of the table, not on a cell of another object (D189 item 3). */
export function isFree(range: CanvasRange, id: string, objects: readonly CanvasObject[], grid: Grid, tableRow: number): boolean {
  const rect = rectOf(range);
  if (rect.c1 < 1 || rect.r1 < 1 || rect.c2 > grid.columns || rect.r2 > grid.rows) return false;
  if (rect.r1 <= tableRow && rect.r2 >= tableRow) return false;
  return !objects.some((o) => {
    if (o.id === id) return false;
    const cells = cellsOf(o);
    return cells !== null && overlap(rect, cells);
  });
}

/**
 * The place nearest to where a drop landed that is free: the same size, searched by the number of cells away, down before up before right before left,
 * so the same drop always gives the same place. Null when the grid has none. An image is exempt from the collision rule and only avoids the first row of the table.
 */
export function nearestFreePlace(object: CanvasObject, want: CanvasRange, objects: readonly CanvasObject[], grid: Grid, tableRow: number): CanvasRange | null {
  const at = (dCol: number, dRow: number): CanvasRange => ({ ...want, col: want.col + dCol, row: want.row + dRow });
  const ok = (r: CanvasRange): boolean => (object.kind === 'image' ? r.col >= 1 && r.row >= 1 && r.col <= grid.columns && r.row <= grid.rows && r.row !== tableRow : isFree(r, object.id, objects, grid, tableRow));
  const limit = grid.columns + grid.rows;
  for (let d = 0; d <= limit; d++) {
    // The cells at the distance d, in the order down, up, right, left (the first of each pair of equal distance wins).
    for (let dr = d; dr >= -d; dr--) {
      const rest = d - Math.abs(dr);
      const options = rest === 0 ? [0] : [rest, -rest];
      for (const dc of options) {
        // Down (dr > 0) is tried before up (dr < 0); at the same row, right before left.
        const r = at(dc, dr);
        if (ok(r)) return r;
      }
    }
  }
  return null;
}

/** An alignment guide: a vertical line at the column edge `at` (0 is the left edge of the sheet) or a horizontal one at the row edge `at`. */
export interface Guide {
  axis: 'x' | 'y';
  at: number;
  /** What it lines up with: another object, or the margin of the sheet. */
  with: string;
}

/**
 * The guides that show while an object is dragged: its left, right and middle edges against those of the other objects and the margins of the sheet, and
 * its top, bottom and middle against theirs. The middle is a half cell, so it is compared as twice its value.
 */
export function guidesFor(moving: CanvasRange, others: readonly { id: string; range: CanvasRange }[], grid: Grid): Guide[] {
  const out: Guide[] = [];
  const xs = (r: CanvasRange): number[] => [(r.col - 1) * 2, (r.col - 1 + r.cols) * 2, (r.col - 1) * 2 + r.cols];
  const ys = (r: CanvasRange): number[] => [(r.row - 1) * 2, (r.row - 1 + r.rows) * 2, (r.row - 1) * 2 + r.rows];
  const add = (axis: 'x' | 'y', doubled: number, who: string): void => {
    if (!out.some((g) => g.axis === axis && g.at === doubled / 2 && g.with === who)) out.push({ axis, at: doubled / 2, with: who });
  };
  const me = { x: xs(moving), y: ys(moving) };
  const margins = { x: [0, grid.columns * 2], y: [0] };
  for (const m of margins.x) if (me.x.some((v) => v === m)) add('x', m, 'margin');
  for (const m of margins.y) if (me.y.some((v) => v === m)) add('y', m, 'margin');
  for (const o of others) {
    const t = { x: xs(o.range), y: ys(o.range) };
    for (const v of me.x) if (t.x.includes(v)) add('x', v, o.id);
    for (const v of me.y) if (t.y.includes(v)) add('y', v, o.id);
  }
  return out;
}
