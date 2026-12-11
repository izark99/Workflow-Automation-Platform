import { describe, expect, it } from 'vitest';
import { ROW_POINTS } from '../pagination';
import { arrowStep, boxOf, cellAt, cellsOf, columnEdges, gridOf, guidesFor, HANDLES, isFree, minSize, moveBy, moveTable, nearestFreePlace, rectOf, resizeBy } from './grid';
import type { CanvasObject, CanvasRange } from './types';

const grid = gridOf(6, 30);
const text = (id: string, col: number, row: number, cols = 2, rows = 1): CanvasObject => ({ id, kind: 'text', mode: 'first', col, cols, row, rows, text: id, align: 'left', bold: false, size: 'normal' });
const sign = (id: string, row: number, signers = 2, name = ''): CanvasObject => ({ id, kind: 'signatures', mode: 'follows', col: 1, cols: 4, row, rows: 6, signers: Array.from({ length: signers }, () => ({ title: 'T', line: 'L', name })) });
const img = (id: string, col: number, row: number): CanvasObject => ({ id, kind: 'image', mode: 'first', col, row, offsetX: 0, offsetY: 0, width: 10, height: 10, keepShape: true, alt: '', type: 'image/png', data: 'AAAA' });
const r = (col: number, cols: number, row: number, rows: number): CanvasRange => ({ col, cols, row, rows });

describe('the grid', () => {
  it('is cut to the limits of the layout', () => {
    expect(gridOf(0, 0)).toEqual({ columns: 1, rows: 1 });
    expect(gridOf(100, 1000)).toEqual({ columns: 60, rows: 400 });
  });
  it('turns the widths of the columns into edges, and a point of the page into a cell', () => {
    const edges = columnEdges([50, 100, 50]);
    expect(edges).toEqual([0, 50, 150, 200]);
    const g = gridOf(3, 20);
    expect(cellAt(0, 0, edges, g)).toEqual({ col: 1, row: 1 });
    expect(cellAt(49.9, ROW_POINTS - 0.1, edges, g)).toEqual({ col: 1, row: 1 });
    expect(cellAt(50, ROW_POINTS, edges, g)).toEqual({ col: 2, row: 2 });
    expect(cellAt(199, 5 * ROW_POINTS, edges, g)).toEqual({ col: 3, row: 6 });
  });
  it('snaps a point outside the sheet to the nearest cell', () => {
    const edges = columnEdges([50, 50]);
    const g = gridOf(2, 5);
    expect(cellAt(-30, -30, edges, g)).toEqual({ col: 1, row: 1 });
    expect(cellAt(900, 9000, edges, g)).toEqual({ col: 2, row: 5 });
  });
  it('gives the box of a range in points', () => {
    expect(boxOf(r(2, 2, 3, 2), columnEdges([50, 100, 50, 10]))).toEqual({ x: 50, y: 2 * ROW_POINTS, width: 150, height: 2 * ROW_POINTS });
  });
  it('holds cells for a text box and the signatures only', () => {
    expect(cellsOf(text('t', 2, 3, 3, 2))).toEqual({ c1: 2, c2: 4, r1: 3, r2: 4 });
    expect(cellsOf(img('i', 1, 1))).toBeNull();
    expect(cellsOf({ id: 'n', kind: 'pageNumbers', mode: 'every', align: 'left' })).toBeNull();
    expect(rectOf(r(1, 4, 8, 6))).toEqual({ c1: 1, c2: 4, r1: 8, r2: 13 });
  });
});

describe('move', () => {
  it('moves by whole cells and stays inside the grid', () => {
    expect(moveBy(r(2, 2, 3, 1), 1, 2, grid)).toEqual(r(3, 2, 5, 1));
    expect(moveBy(r(2, 2, 3, 1), -9, -9, grid)).toEqual(r(1, 2, 1, 1));
    expect(moveBy(r(2, 2, 3, 2), 9, 99, grid)).toEqual(r(5, 2, 29, 2));
  });
  it('moves the table up and down only, and keeps it on the grid', () => {
    expect(moveTable(4, 3, grid)).toBe(7);
    expect(moveTable(4, -9, grid)).toBe(1);
    expect(moveTable(4, 99, grid)).toBe(30);
  });
  it('the arrow keys move one cell, and ten with Shift', () => {
    expect(arrowStep('ArrowLeft', false)).toEqual({ dCol: -1, dRow: 0 });
    expect(arrowStep('ArrowDown', true)).toEqual({ dCol: 0, dRow: 10 });
    expect(arrowStep('ArrowUp', false)).toEqual({ dCol: 0, dRow: -1 });
    expect(arrowStep('ArrowRight', true)).toEqual({ dCol: 10, dRow: 0 });
    expect(arrowStep('a', false)).toBeNull();
  });
});

describe('resize', () => {
  const start = r(3, 2, 5, 3);
  it('moves the edge of the handle and keeps the opposite one', () => {
    expect(resizeBy(start, 'e', 2, 0, { cols: 1, rows: 1 }, grid)).toEqual(r(3, 4, 5, 3));
    expect(resizeBy(start, 'w', -2, 0, { cols: 1, rows: 1 }, grid)).toEqual(r(1, 4, 5, 3));
    expect(resizeBy(start, 's', 0, 2, { cols: 1, rows: 1 }, grid)).toEqual(r(3, 2, 5, 5));
    expect(resizeBy(start, 'n', 0, -2, { cols: 1, rows: 1 }, grid)).toEqual(r(3, 2, 3, 5));
    expect(resizeBy(start, 'se', 1, 1, { cols: 1, rows: 1 }, grid)).toEqual(r(3, 3, 5, 4));
    expect(resizeBy(start, 'nw', -1, -1, { cols: 1, rows: 1 }, grid)).toEqual(r(2, 3, 4, 4));
    expect(resizeBy(start, 'ne', 1, -1, { cols: 1, rows: 1 }, grid)).toEqual(r(3, 3, 4, 4));
    expect(resizeBy(start, 'sw', -1, 1, { cols: 1, rows: 1 }, grid)).toEqual(r(2, 3, 5, 4));
  });
  it('never goes below the minimum size, whichever handle is dragged past the other side', () => {
    for (const h of HANDLES) {
      const out = resizeBy(start, h, -50, -50, { cols: 2, rows: 2 }, grid);
      expect(out.cols).toBeGreaterThanOrEqual(2);
      expect(out.rows).toBeGreaterThanOrEqual(2);
      const out2 = resizeBy(start, h, 50, 50, { cols: 2, rows: 2 }, grid);
      expect(out2.cols).toBeGreaterThanOrEqual(2);
      expect(out2.rows).toBeGreaterThanOrEqual(2);
    }
    expect(resizeBy(start, 'e', -9, 0, { cols: 2, rows: 1 }, grid)).toEqual(r(3, 2, 5, 3));
    expect(resizeBy(start, 'w', 9, 0, { cols: 2, rows: 1 }, grid)).toEqual(r(3, 2, 5, 3));
  });
  it('stays inside the grid', () => {
    expect(resizeBy(start, 'e', 99, 0, { cols: 1, rows: 1 }, grid)).toEqual(r(3, 4, 5, 3));
    expect(resizeBy(start, 's', 0, 99, { cols: 1, rows: 1 }, grid)).toEqual(r(3, 2, 5, 26));
    expect(resizeBy(start, 'nw', -99, -99, { cols: 1, rows: 1 }, grid)).toEqual(r(1, 4, 1, 7));
  });
  it('the minimum size of the signatures is a column for each signer and the rows of the block', () => {
    expect(minSize(text('t', 1, 1))).toEqual({ cols: 1, rows: 1 });
    expect(minSize(sign('s', 8, 3))).toEqual({ cols: 3, rows: 6 });
    expect(minSize(sign('s', 8, 3, 'N'))).toEqual({ cols: 3, rows: 7 });
  });
});

describe('the nearest free place', () => {
  const T = 5;
  const a = text('a', 1, 2, 3);
  it('is the place itself when it is free', () => {
    const t = text('t', 1, 8);
    expect(nearestFreePlace(t, r(1, 2, 8, 1), [a, t], grid, T)).toEqual(r(1, 2, 8, 1));
  });
  it('moves a drop that lands on a taken cell to the nearest free one, down before up', () => {
    const t = text('t', 1, 8);
    expect(nearestFreePlace(t, r(2, 2, 2, 1), [a, t], grid, T)).toEqual(r(2, 2, 3, 1));
    // Row 3 is taken too, so the nearest free place is the row above.
    const wall = text('w', 1, 3, 6);
    expect(nearestFreePlace(t, r(1, 2, 2, 1), [a, wall, t], grid, T)).toEqual(r(1, 2, 1, 1));
  });
  it('never lands on the first row of the table, whatever the size', () => {
    const t = text('t', 1, 8, 2, 2);
    const p = nearestFreePlace(t, r(1, 2, 4, 2), [t], grid, T)!;
    expect(p.row + p.rows - 1 < T || p.row > T).toBe(true);
    expect(p).toEqual(r(1, 2, 3, 2));
  });
  it('is the same for the same drop, and null when the grid is full', () => {
    const t = text('t', 1, 8);
    expect(nearestFreePlace(t, r(2, 2, 2, 1), [a, t], grid, T)).toEqual(nearestFreePlace(t, r(2, 2, 2, 1), [a, t], grid, T));
    const tiny = gridOf(2, 2);
    const full = text('f', 1, 1, 2, 2);
    const t2 = text('t', 1, 1, 2, 1);
    expect(nearestFreePlace(t2, r(1, 2, 1, 1), [full, t2], tiny, 99)).toBeNull();
  });
  it('lets an image land on a taken cell, but not on the first row of the table', () => {
    const i = img('i', 1, 2);
    expect(nearestFreePlace(i, r(1, 1, 2, 1), [a, i], grid, T)).toEqual(r(1, 1, 2, 1));
    expect(nearestFreePlace(i, r(1, 1, T, 1), [a, i], grid, T)).toEqual(r(1, 1, T + 1, 1));
  });
  it('is free when it holds no cell of another object, ignoring itself', () => {
    expect(isFree(r(1, 3, 2, 1), 'a', [a], grid, T)).toBe(true);
    expect(isFree(r(1, 3, 2, 1), 'x', [a], grid, T)).toBe(false);
    expect(isFree(r(5, 3, 8, 1), 'x', [a], grid, T)).toBe(false);
    expect(isFree(r(1, 1, 3, 3), 'x', [], grid, T)).toBe(false);
  });
});

describe('the guides', () => {
  const others = [
    { id: 'a', range: r(3, 2, 2, 2) },
    { id: 'b', range: r(1, 1, 10, 1) },
  ];
  it('shows the edges that line up with another object and with the margins', () => {
    const g = guidesFor(r(3, 3, 6, 1), others, gridOf(6, 30));
    expect(g).toContainEqual({ axis: 'x', at: 2, with: 'a' });
    expect(g).not.toContainEqual({ axis: 'x', at: 0, with: 'margin' });
    expect(guidesFor(r(1, 6, 6, 1), [], gridOf(6, 30))).toEqual([
      { axis: 'x', at: 0, with: 'margin' },
      { axis: 'x', at: 6, with: 'margin' },
    ]);
    expect(guidesFor(r(2, 1, 1, 1), [], gridOf(6, 30))).toEqual([{ axis: 'y', at: 0, with: 'margin' }]);
  });
  it('shows a horizontal guide for the top, bottom and middle of another object', () => {
    // a holds rows 2 and 3: its top edge is at 1, its middle at 2, its bottom edge at 3.
    expect(guidesFor(r(1, 1, 2, 2), others, gridOf(6, 30)).filter((g) => g.axis === 'y')).toEqual([
      { axis: 'y', at: 1, with: 'a' },
      { axis: 'y', at: 3, with: 'a' },
      { axis: 'y', at: 2, with: 'a' },
    ]);
    expect(guidesFor(r(1, 1, 3, 1), others, gridOf(6, 30)).filter((g) => g.axis === 'y')).toEqual([
      { axis: 'y', at: 2, with: 'a' },
      { axis: 'y', at: 3, with: 'a' },
    ]);
  });
  it('shows the middle, in half cells', () => {
    // a spans columns 3 and 4 (edges 2 and 4, middle 3); a text of 2 columns at column 2 spans 1 to 3 (middle 2); one of 3 columns at column 2 has the middle 3.5.
    expect(guidesFor(r(2, 2, 6, 1), others, gridOf(6, 30))).toContainEqual({ axis: 'x', at: 3, with: 'a' });
  });
  it('has nothing when nothing lines up', () => {
    expect(guidesFor(r(6, 1, 8, 1), others.slice(0, 1), gridOf(10, 30))).toEqual([]);
  });
});
