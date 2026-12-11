// The keyboard way to move and resize the selected object (SPEC 22.1 item 4): the arrows move it by one cell (ten with Shift), Alt and the arrows resize it
// (Right and Left change the width, Down and Up the height). Pure: no React. The result is the canvas and what a screen reader hears.
import { arrowStep, minSize, moveBy, moveTable, resizeBy } from '../../../engine/output/print/canvas/grid';
import type { Grid } from '../../../engine/output/print/canvas/grid';
import type { CanvasObject, CanvasRange, PrintCanvas } from '../../../engine/output/print/canvas/types';
import { rangeOf, settle } from './drag-logic';

export interface KeyMove {
  kind: 'move' | 'resize';
  /** The cells to move by, or to add to the width and the height. */
  dCol: number;
  dRow: number;
}

/** What a key means for the selected object, or null for a key that is not an arrow. */
export function keyMove(key: string, shift: boolean, alt: boolean): KeyMove | null {
  const step = arrowStep(key, shift);
  if (!step) return null;
  return { kind: alt ? 'resize' : 'move', dCol: step.dCol, dRow: step.dRow };
}

export interface KeyResult {
  canvas: PrintCanvas;
  /** The object after the change, for its new place in the announcement. */
  object: CanvasObject;
  kind: 'move' | 'resize';
}

/** Applies a move or a resize to one object. Null when it changes nothing (a wall, the table sideways, an object with no place, an image resize). */
export function applyKey(canvas: PrintCanvas, id: string, move: KeyMove, grid: Grid): KeyResult | null {
  const o = canvas.objects.find((x) => x.id === id);
  const base = o ? rangeOf(o) : null;
  if (!o || !base) return null;
  let want: CanvasRange;
  if (o.kind === 'table') {
    if (move.kind === 'resize' || move.dRow === 0) return null;
    want = { ...base, row: moveTable(base.row, move.dRow, grid) };
  } else if (move.kind === 'resize') {
    if (o.kind === 'image') return null;
    // Right and Left move the east edge, Down and Up the south edge.
    want = resizeBy(base, move.dCol !== 0 ? 'e' : 's', move.dCol, move.dRow, minSize(o), grid);
  } else {
    want = moveBy(base, move.dCol, move.dRow, grid);
  }
  if (want.col === base.col && want.cols === base.cols && want.row === base.row && want.rows === base.rows) return null;
  const next = settle(canvas, id, want, grid);
  const after = next.objects.find((x) => x.id === id)!;
  const now = rangeOf(after)!;
  if (now.col === base.col && now.cols === base.cols && now.row === base.row && now.rows === base.rows) return null;
  return { canvas: next, object: after, kind: move.kind };
}
