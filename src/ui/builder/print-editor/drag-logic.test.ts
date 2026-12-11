import { describe, expect, it } from 'vitest';
import type { PrintCanvas } from '../../../engine/output/print/canvas/types';
import { dragRange, edgesOf, gridFor, guidesOf, settle, sheetPoint, startDrag, withRange } from './drag-logic';

const canvas = (): PrintCanvas => ({
  objects: [
    { id: 'a', kind: 'text', mode: 'first', col: 2, cols: 2, row: 1, rows: 1, text: 'A', align: 'left', bold: false, size: 'normal' },
    { id: 'table', kind: 'table', mode: 'first', col: 1, row: 4, repeatHeader: true },
    { id: 'b', kind: 'text', mode: 'follows', col: 1, cols: 2, row: 8, rows: 1, text: 'B', align: 'left', bold: false, size: 'normal' },
  ],
});
const edges = edgesOf([50, 50, 50, 50]);
const grid = gridFor(4);
const at = (col: number, row: number) => ({ x: edges[col - 1]! + 5, y: (row - 1) * 15 + 5 });

describe('the pointer on the sheet', () => {
  it('turns a position on the screen into points of the sheet, from the margins and the scales', () => {
    const g = { left: 100, top: 50, viewScale: 1, planScale: 100, margins: 'normal' as const };
    const p = sheetPoint(g, 100 + (0.7 * 96) + 40, 50 + 0.75 * 96 + 20);
    expect(Math.round(p.x)).toBe(30);
    expect(Math.round(p.y)).toBe(15);
  });
  it('a sheet scaled down by the plan has more points under one pixel', () => {
    const a = sheetPoint({ left: 0, top: 0, viewScale: 1, planScale: 100, margins: 'narrow' }, 400, 400);
    const b = sheetPoint({ left: 0, top: 0, viewScale: 1, planScale: 50, margins: 'narrow' }, 400, 400);
    expect(b.x).toBeGreaterThan(a.x);
  });
});

describe('moving and resizing by the cell of the pointer', () => {
  it('moves by the cells between where it was grabbed and where it is now, and stays in the grid', () => {
    const c = canvas();
    const d = startDrag(c.objects[0]!, null, at(2, 1), edges, grid);
    expect(dragRange(d, at(3, 3), edges, grid)).toEqual({ col: 3, cols: 2, row: 3, rows: 1 });
    expect(dragRange(d, at(4, 1), edges, grid)).toEqual({ col: 3, cols: 2, row: 1, rows: 1 });
    expect(dragRange(d, { x: -50, y: -50 }, edges, grid)).toEqual({ col: 1, cols: 2, row: 1, rows: 1 });
  });
  it('resizes with a handle: the opposite edge stays, and the size stays at least one cell', () => {
    const c = canvas();
    const d = startDrag(c.objects[0]!, 'e', at(3, 1), edges, grid);
    expect(dragRange(d, at(4, 1), edges, grid)).toEqual({ col: 2, cols: 3, row: 1, rows: 1 });
    const w = startDrag(c.objects[0]!, 'w', at(2, 1), edges, grid);
    expect(dragRange(w, at(4, 1), edges, grid)).toEqual({ col: 3, cols: 1, row: 1, rows: 1 });
  });
  it('moves the table up and down only', () => {
    const d = startDrag(canvas().objects[1]!, null, at(1, 4), edges, grid);
    expect(dragRange(d, at(4, 6), edges, grid)).toEqual({ col: 1, cols: 1, row: 6, rows: 1 });
  });
  it('gives nothing for the page numbers', () => {
    const o = { id: 'p', kind: 'pageNumbers', mode: 'every', align: 'center' } as const;
    expect(dragRange(startDrag(o, null, at(1, 1), edges, grid), at(2, 2), edges, grid)).toBeNull();
  });
});

describe('the drop', () => {
  it('keeps a free range and moves a range on the table row or on another object to the nearest free place', () => {
    const c = canvas();
    expect(settle(c, 'a', { col: 1, cols: 2, row: 2, rows: 1 }, grid).objects[0]).toMatchObject({ col: 1, row: 2 });
    const onTable = settle(c, 'a', { col: 2, cols: 2, row: 4, rows: 1 }, grid).objects[0]! as { row: number };
    expect(onTable.row).not.toBe(4);
    const onB = settle(c, 'a', { col: 1, cols: 2, row: 8, rows: 1 }, grid).objects[0]! as { col: number; row: number };
    expect([onB.col, onB.row]).not.toEqual([1, 8]);
  });
  it('is the same drop, the same place', () => {
    const c = canvas();
    const want = { col: 1, cols: 2, row: 4, rows: 1 };
    expect(settle(c, 'a', want, grid)).toEqual(settle(c, 'a', want, grid));
  });
  it('puts an object at a range, and the guides line up with the other objects', () => {
    const c = withRange(canvas(), 'a', { col: 1, cols: 2, row: 8, rows: 1 });
    expect(c.objects[0]).toMatchObject({ col: 1, row: 8 });
    const g = guidesOf(c, 'a', { col: 1, cols: 2, row: 6, rows: 1 }, grid);
    expect(g.some((x) => x.axis === 'x' && x.with === 'b')).toBe(true);
  });
});
