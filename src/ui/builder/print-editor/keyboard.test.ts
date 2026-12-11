import { describe, expect, it } from 'vitest';
import type { PrintCanvas } from '../../../engine/output/print/canvas/types';
import { gridFor } from './drag-logic';
import { applyKey, keyMove } from './keyboard';

const grid = gridFor(6);
const canvas = (): PrintCanvas => ({
  objects: [
    { id: 'a', kind: 'text', mode: 'first', col: 2, cols: 2, row: 1, rows: 1, text: 'A', align: 'left', bold: false, size: 'normal' },
    { id: 'table', kind: 'table', mode: 'first', col: 1, row: 4, repeatHeader: true },
    { id: 'p', kind: 'pageNumbers', mode: 'every', align: 'center' },
  ],
});
const place = (c: PrintCanvas, id: string) => c.objects.find((o) => o.id === id) as unknown as { col: number; cols: number; row: number; rows: number };

describe('the keys', () => {
  it('maps the arrows to a move, Shift to ten cells and Alt to a resize, and other keys to nothing', () => {
    expect(keyMove('ArrowRight', false, false)).toEqual({ kind: 'move', dCol: 1, dRow: 0 });
    expect(keyMove('ArrowDown', true, false)).toEqual({ kind: 'move', dCol: 0, dRow: 10 });
    expect(keyMove('ArrowLeft', false, true)).toEqual({ kind: 'resize', dCol: -1, dRow: 0 });
    expect(keyMove('a', false, false)).toBeNull();
  });
});

describe('the selected object by keyboard', () => {
  it('moves by one cell, and stays at the wall', () => {
    const r = applyKey(canvas(), 'a', keyMove('ArrowRight', false, false)!, grid)!;
    expect(place(r.canvas, 'a')).toMatchObject({ col: 3, row: 1 });
    expect(applyKey(canvas(), 'a', keyMove('ArrowUp', false, false)!, grid)).toBeNull();
    expect(applyKey(canvas(), 'a', keyMove('ArrowLeft', true, false)!, grid)!.canvas.objects[0]).toMatchObject({ col: 1 });
  });
  it('resizes with Alt: the width with the horizontal arrows, the height with the vertical ones, never below one cell', () => {
    const wide = applyKey(canvas(), 'a', keyMove('ArrowRight', false, true)!, grid)!;
    expect(place(wide.canvas, 'a')).toMatchObject({ col: 2, cols: 3 });
    const narrow = applyKey(canvas(), 'a', keyMove('ArrowLeft', false, true)!, grid)!;
    expect(place(narrow.canvas, 'a')).toMatchObject({ cols: 1 });
    expect(applyKey(narrow.canvas, 'a', keyMove('ArrowLeft', false, true)!, grid)).toBeNull();
    const tall = applyKey(canvas(), 'a', keyMove('ArrowDown', false, true)!, grid)!;
    expect(place(tall.canvas, 'a')).toMatchObject({ rows: 2 });
  });
  it('a move onto the table row goes to the nearest free place, as a drop does', () => {
    const c = { objects: [{ ...canvas().objects[0]!, row: 3 }, ...canvas().objects.slice(1)] } as PrintCanvas;
    const r = applyKey(c, 'a', keyMove('ArrowDown', false, false)!, grid)!;
    expect(place(r.canvas, 'a').row).not.toBe(4);
  });
  it('moves the table up and down only, and gives nothing for the page numbers', () => {
    expect(applyKey(canvas(), 'table', keyMove('ArrowRight', false, false)!, grid)).toBeNull();
    expect(applyKey(canvas(), 'table', keyMove('ArrowDown', false, false)!, grid)!.canvas.objects[1]).toMatchObject({ row: 5 });
    expect(applyKey(canvas(), 'table', keyMove('ArrowDown', false, true)!, grid)).toBeNull();
    expect(applyKey(canvas(), 'p', keyMove('ArrowDown', false, false)!, grid)).toBeNull();
  });
});
