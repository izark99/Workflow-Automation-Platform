import { describe, expect, it } from 'vitest';
import { CANVAS_LIMITS } from '../../../engine/output/print/canvas/types';
import type { PrintCanvas } from '../../../engine/output/print/canvas/types';
import { gridFor } from './drag-logic';
import { addBlock, addObject, canDelete, deleteObject, duplicateObject, freeNumberMode, reorder } from './editor-ops';

const grid = gridFor(4);
const base = (): PrintCanvas => ({
  objects: [
    { id: 'text-1', kind: 'text', mode: 'first', col: 1, cols: 3, row: 1, rows: 1, text: 'A', align: 'left', bold: false, size: 'normal' },
    { id: 'table', kind: 'table', mode: 'first', col: 1, row: 3, repeatHeader: true },
  ],
});

describe('adding an object', () => {
  it('adds a text box at the first free place, with a new id, and selects nothing else', () => {
    const a = addObject(base(), 'text', grid, 'Text')!;
    expect(a.id).toBe('text-2');
    const o = a.canvas.objects.at(-1)! as { row: number; col: number; text: string };
    expect(o.text).toBe('Text');
    expect(o.row).not.toBe(1);
    expect(o.row).not.toBe(3);
  });
  it('adds the signatures under the table, with one signer and the width of the table', () => {
    const o = addObject(base(), 'signatures', grid, '')!.canvas.objects.at(-1)! as { row: number; cols: number; mode: string; signers: unknown[] };
    expect(o.row).toBeGreaterThan(3);
    expect(o).toMatchObject({ cols: 4, mode: 'follows' });
    expect(o.signers).toHaveLength(1);
  });
  it('gives each page numbers object its own mode and stops at four', () => {
    let c = base();
    const modes: string[] = [];
    for (let i = 0; i < 4; i++) {
      const a = addObject(c, 'pageNumbers', grid, '')!;
      c = a.canvas;
      modes.push((c.objects.at(-1) as { mode: string }).mode);
    }
    expect(new Set(modes).size).toBe(4);
    expect(addBlock(c, 'pageNumbers')).toBe('pageNumbers');
    expect(addObject(c, 'pageNumbers', grid, '')).toBeNull();
    expect(freeNumberMode(c)).toBeNull();
  });
  it('has one table only, and at most 60 objects', () => {
    expect(addBlock(base(), 'table')).toBe('table');
    expect(addObject(base(), 'table', grid, '')).toBeNull();
    let c = base();
    while (c.objects.length < CANVAS_LIMITS.objects) c = { objects: [...c.objects, { ...(c.objects[0] as object), id: `t${c.objects.length}` } as never] };
    expect(addBlock(c, 'text')).toBe('objects');
  });
});

describe('delete, duplicate and order', () => {
  it('deletes an object but never the table', () => {
    expect(deleteObject(base(), 'text-1').objects.map((o) => o.id)).toEqual(['table']);
    expect(canDelete(base().objects[1])).toBe(false);
    expect(deleteObject(base(), 'table').objects).toHaveLength(2);
  });
  it('duplicates a text box under itself on a free place, and not the table', () => {
    const d = duplicateObject(base(), 'text-1', grid)!;
    const copy = d.canvas.objects.at(-1)! as { id: string; row: number; text: string };
    expect(copy.id).toBe('text-2');
    expect(copy.text).toBe('A');
    expect(copy.row).not.toBe(1);
    expect(copy.row).not.toBe(3);
    expect(duplicateObject(base(), 'table', grid)).toBeNull();
  });
  it('moves an object one step forward or backward and stops at the ends', () => {
    const c = base();
    expect(reorder(c, 'text-1', 'forward').objects.map((o) => o.id)).toEqual(['table', 'text-1']);
    expect(reorder(c, 'text-1', 'backward')).toBe(c);
    expect(reorder(c, 'table', 'forward')).toBe(c);
  });
});
