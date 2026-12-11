// The operations of the toolbar on the canvas (SPEC 22.1 items 3 and 4): add, delete, duplicate, forward and backward, and the limits. Pure: no React, no DOM.
import { nearestFreePlace } from '../../../engine/output/print/canvas/grid';
import type { Grid } from '../../../engine/output/print/canvas/grid';
import { tableOf } from '../../../engine/output/print/canvas/place';
import { CANVAS_LIMITS, PAGE_MODES } from '../../../engine/output/print/canvas/types';
import type { CanvasObject, CanvasRange, ObjectKind, PageMode, PrintCanvas } from '../../../engine/output/print/canvas/types';
import { newSigner } from '../../../engine/output/print/settings';
import { newId } from './editor-edit';
import { rangeOf, withRange } from './drag-logic';
import { placedSize } from './image-file';
import type { ReadImage } from './image-file';

/** The kinds that the toolbar adds with one click; an image needs a file and is added in the image task. */
export const ADDABLE = ['text', 'table', 'signatures', 'pageNumbers'] as const satisfies readonly ObjectKind[];
export type Addable = (typeof ADDABLE)[number];

/** Why an object cannot be added, or null when it can. */
export type AddBlock = 'objects' | 'table' | 'pageNumbers' | null;

/** The page mode that a new page numbers object gets: the first mode that has none yet, or null when every mode has one. */
export function freeNumberMode(canvas: PrintCanvas): PageMode | null {
  const taken = new Set(canvas.objects.filter((o) => o.kind === 'pageNumbers').map((o) => o.mode));
  return PAGE_MODES.find((m) => !taken.has(m)) ?? null;
}

export function addBlock(canvas: PrintCanvas, kind: Addable): AddBlock {
  if (canvas.objects.length >= CANVAS_LIMITS.objects) return 'objects';
  if (kind === 'table' && canvas.objects.some((o) => o.kind === 'table')) return 'table';
  if (kind === 'pageNumbers' && freeNumberMode(canvas) === null) return 'pageNumbers';
  return null;
}

export interface Added {
  canvas: PrintCanvas;
  id: string;
}

/** Adds an object near the top left, or under the table for the signatures, at the nearest free place. Returns the canvas unchanged when the limit says no. */
export function addObject(canvas: PrintCanvas, kind: Addable, grid: Grid, sampleText: string): Added | null {
  if (addBlock(canvas, kind) !== null) return null;
  const id = newId(canvas, kind);
  const t = tableOf(canvas);
  const cols = Math.max(1, Math.min(grid.columns, 3));
  let object: CanvasObject;
  if (kind === 'text') object = { id, kind, mode: 'first', col: 1, cols, row: 1, rows: 1, text: sampleText, align: 'left', bold: false, size: 'normal' };
  else if (kind === 'signatures') object = { id, kind, mode: 'follows', col: 1, cols: Math.max(1, grid.columns), row: t.row + 2, rows: 6, signers: [newSigner()] };
  else if (kind === 'pageNumbers') object = { id, kind, mode: freeNumberMode(canvas)!, align: 'center' };
  else object = { id, kind: 'table', mode: 'first', col: 1, row: t.row, repeatHeader: true };
  const want = rangeOf(object);
  if (want && kind !== 'table') {
    const place = nearestFreePlace(object, want, canvas.objects, grid, t.row);
    if (!place) return null;
    object = (kind === 'text' || kind === 'signatures') ? { ...object, ...place } : object;
  }
  return { canvas: { objects: [...canvas.objects, object] }, id };
}

/** The table cannot be deleted: a sheet always has its table. */
export const canDelete = (o: CanvasObject | undefined): boolean => o !== undefined && o.kind !== 'table';

export function deleteObject(canvas: PrintCanvas, id: string): PrintCanvas {
  const o = canvas.objects.find((x) => x.id === id);
  return canDelete(o) ? { objects: canvas.objects.filter((x) => x.id !== id) } : canvas;
}

/** A copy of an object under it at the nearest free place (page numbers: in another mode). The table has no copy. */
export function duplicateObject(canvas: PrintCanvas, id: string, grid: Grid): Added | null {
  const o = canvas.objects.find((x) => x.id === id);
  if (!o || o.kind === 'table' || canvas.objects.length >= CANVAS_LIMITS.objects) return null;
  const copyId = newId(canvas, o.kind);
  if (o.kind === 'pageNumbers') {
    const mode = freeNumberMode(canvas);
    return mode ? { canvas: { objects: [...canvas.objects, { ...o, id: copyId, mode }] }, id: copyId } : null;
  }
  const copy = structuredClone(o) as CanvasObject;
  copy.id = copyId;
  const range = rangeOf(copy);
  if (!range) return null;
  const want: CanvasRange = { ...range, row: range.row + range.rows };
  const place = nearestFreePlace(copy, want, canvas.objects, grid, tableOf(canvas).row);
  if (!place) return null;
  return { canvas: withRange({ objects: [...canvas.objects, copy] }, copyId, place), id: copyId };
}

/** One step forward (later in the list, drawn on top) or backward. At the end it stays. */
export function reorder(canvas: PrintCanvas, id: string, direction: 'forward' | 'backward'): PrintCanvas {
  const i = canvas.objects.findIndex((o) => o.id === id);
  const j = direction === 'forward' ? i + 1 : i - 1;
  if (i < 0 || j < 0 || j >= canvas.objects.length) return canvas;
  const objects = [...canvas.objects];
  [objects[i], objects[j]] = [objects[j]!, objects[i]!];
  return { objects };
}

/** Adds a picture at a cell (the top left by default), at its own size shrunk to fit, and moves it off the first row of the table when it lands there. */
export function addImage(canvas: PrintCanvas, image: ReadImage, grid: Grid, at: { col: number; row: number } | null = null): Added | null {
  if (canvas.objects.length >= CANVAS_LIMITS.objects) return null;
  if (canvas.objects.filter((o) => o.kind === 'image').length >= CANVAS_LIMITS.imagesPerSheet) return null;
  const id = newId(canvas, 'image');
  const size = placedSize(image.width, image.height);
  const object: CanvasObject = { id, kind: 'image', mode: 'first', col: at?.col ?? 1, row: at?.row ?? 1, offsetX: 0, offsetY: 0, width: size.width, height: size.height, keepShape: true, alt: '', type: image.type, data: image.data };
  const place = nearestFreePlace(object, { col: object.col, cols: 1, row: object.row, rows: 1 }, canvas.objects, grid, tableOf(canvas).row);
  if (!place) return null;
  return { canvas: { objects: [...canvas.objects, { ...object, col: place.col, row: place.row }] }, id };
}
