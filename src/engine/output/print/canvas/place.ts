// Where the objects of a canvas sit once the rules of D189 are applied (SPEC 22.4 item 4): an object that covers the first row of the table, that cannot be
// written where it is, or that holds the cell of another object is moved to the first free place, with a warning. The reader (`check.ts`) refuses such a
// canvas; this is what the editor and the conversion of an old layout use, and the plan applies it to be safe. No React, no ExcelJS.
import { cellsOf, gridOf, isFree } from './grid';
import type { CanvasObject, CanvasText, CanvasSignatures, PrintCanvas } from './types';

export type CanvasWarningCode = 'coveredTable' | 'belowTable' | 'imageRepeat' | 'insideBand' | 'collision' | 'tooTall' | 'imageOverTable';

export interface CanvasWarning {
  /** The id of the object that the warning is on. */
  id: string;
  code: CanvasWarningCode;
  /** The row the object was moved to, when it was moved. */
  row?: number;
}

const gridObjects = (objects: readonly CanvasObject[]): (CanvasText | CanvasSignatures)[] => objects.filter((o): o is CanvasText | CanvasSignatures => o.kind === 'text' || o.kind === 'signatures');

export function tableOf(canvas: PrintCanvas): { row: number; col: number; repeatHeader: boolean } {
  const t = canvas.objects.find((o) => o.kind === 'table');
  return t && t.kind === 'table' ? { row: t.row, col: t.col, repeatHeader: t.repeatHeader } : { row: 1, col: 1, repeatHeader: true };
}

/** The objects as they are placed, in the order of their rows, and the warnings. The objects that are not moved are the same values. */
export function placeObjects(canvas: PrintCanvas): { objects: CanvasObject[]; warnings: CanvasWarning[] } {
  const warnings: CanvasWarning[] = [];
  const T = tableOf(canvas).row;
  const moved = new Map<string, CanvasObject>();
  const move = (o: CanvasObject, patch: Partial<CanvasObject>, code: CanvasWarningCode, row?: number): CanvasObject => {
    const next = { ...(moved.get(o.id) ?? o), ...patch } as CanvasObject;
    moved.set(o.id, next);
    warnings.push({ id: o.id, code, ...(row !== undefined ? { row } : {}) });
    return next;
  };
  const current = (o: CanvasObject): CanvasObject => moved.get(o.id) ?? o;
  const span = (o: CanvasObject): { from: number; to: number } | null => (o.kind === 'text' || o.kind === 'signatures' ? { from: o.row, to: o.row + o.rows - 1 } : o.kind === 'image' ? { from: o.row, to: o.row } : null);
  const placeable = canvas.objects.filter((o) => o.kind !== 'table' && o.kind !== 'pageNumbers');

  for (const src of placeable) {
    const o = current(src);
    const s = span(o)!;
    if (s.from <= T && s.to >= T) move(o, { row: T + 1 } as Partial<CanvasObject>, 'coveredTable', T + 1);
  }
  for (const src of placeable) {
    const o = current(src);
    if ('row' in o && o.row < T && (o.mode === 'last' || o.mode === 'follows')) move(o, { row: T + 1 } as Partial<CanvasObject>, 'belowTable', T + 1);
    else if ('row' in o && o.row < T && o.kind === 'image' && o.mode === 'every') move(o, { mode: 'first' } as Partial<CanvasObject>, 'imageRepeat');
  }
  const now = placeable.map(current);
  const band = Math.min(Infinity, ...gridObjects(now).filter((o) => o.row < T && o.mode === 'every').map((o) => o.row));
  for (const src of placeable) {
    const o = current(src);
    if ((o.kind === 'text' || o.kind === 'signatures') && o.row < T && o.mode === 'first' && o.row + o.rows - 1 >= band) move(o, { row: T + 1 } as Partial<CanvasObject>, 'insideBand', T + 1);
  }
  // Two objects that hold the same cell: the later one (by row, then column) goes to the next free row below.
  const ordered = placeable.map(current).sort((a, b) => ('row' in a && 'row' in b ? a.row - b.row : 0) || ('col' in a && 'col' in b ? a.col - b.col : 0));
  const placed: CanvasObject[] = [];
  const grid = gridOf(60, 400);
  for (const o0 of ordered) {
    let o = o0;
    if ((o.kind === 'text' || o.kind === 'signatures') && cellsOf(o) !== null) {
      let guard = 0;
      while (!isFree(o, o.id, placed, grid, T) && guard++ < 400) o = { ...o, row: o.row + 1 };
      if (o.row !== (o0 as CanvasText).row) {
        moved.set(o.id, o);
        warnings.push({ id: o.id, code: 'collision', row: o.row });
      }
    }
    placed.push(o);
  }
  const byId = new Map(placed.map((o) => [o.id, o]));
  return { objects: canvas.objects.map((o) => byId.get(o.id) ?? o), warnings };
}
