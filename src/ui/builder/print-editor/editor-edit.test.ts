import { describe, expect, it } from 'vitest';
import type { PrintCanvas } from '../../../engine/output/print/canvas/types';
import { addSignerTo, commitText, textOf, insertToken, modesOf, newId, patchObject, patchSigner, removeSignerFrom, TOKEN_MENU } from './editor-edit';

const canvas = (): PrintCanvas => ({
  objects: [
    { id: 'text-1', kind: 'text', mode: 'first', col: 1, cols: 3, row: 1, rows: 1, text: 'Hi', align: 'left', bold: false, size: 'normal' },
    { id: 'table', kind: 'table', mode: 'first', col: 1, row: 3, repeatHeader: true },
    { id: 'sig', kind: 'signatures', mode: 'follows', col: 1, cols: 3, row: 5, rows: 6, signers: [{ title: 'A', line: 'l', name: '' }] },
  ],
});

describe('the edits of the properties', () => {
  it('changes one object and leaves the others as they are', () => {
    const c = canvas();
    const next = patchObject(c, 'text-1', { text: 'Bye', bold: true });
    expect(next.objects[0]).toMatchObject({ text: 'Bye', bold: true, kind: 'text', id: 'text-1' });
    expect(next.objects[1]).toBe(c.objects[1]);
    expect(patchObject(c, 'missing', { mode: 'every' }).objects).toEqual(c.objects);
  });
  it('keeps the table on the first page whatever the patch says', () => {
    expect(patchObject(canvas(), 'table', { mode: 'every' }).objects[1]).toMatchObject({ mode: 'first' });
    expect(patchObject(canvas(), 'table', { repeatHeader: false }).objects[1]).toMatchObject({ repeatHeader: false });
    expect(modesOf(canvas().objects[1]!)).toEqual([]);
    expect(modesOf(canvas().objects[0]!)).toEqual(['first', 'every', 'last', 'follows']);
  });
  it('adds, changes and removes signers, up to five, and keeps one', () => {
    let c = canvas();
    for (let i = 0; i < 8; i++) c = addSignerTo(c, 'sig');
    const sig = () => c.objects[2] as { signers: { title: string }[] };
    expect(sig().signers).toHaveLength(5);
    c = patchSigner(c, 'sig', 1, { title: 'Boss' });
    expect(sig().signers[1]!.title).toBe('Boss');
    for (let i = 0; i < 8; i++) c = removeSignerFrom(c, 'sig', 0);
    expect(sig().signers).toHaveLength(1);
  });
  it('inserts a token at the caret or over the selection, and {param:key} for param', () => {
    expect(insertToken('Report ', 'flow')).toEqual({ text: 'Report {flow}', caret: 13 });
    expect(insertToken('Report XX end', 'flow', 7, 9)).toEqual({ text: 'Report {flow} end', caret: 13 });
    expect(insertToken('a', 'param', 0).text).toBe('{param:key}a');
    expect(TOKEN_MENU).toContain('param');
    expect(TOKEN_MENU.length).toBeGreaterThan(5);
  });
  it('makes an id that is not used', () => {
    expect(newId(canvas(), 'text')).toBe('text-2');
    expect(newId(canvas(), 'image')).toBe('image-1');
    expect(newId(canvas(), 'pageNumbers')).toBe('page-numbers-1');
  });
});

describe('the edit of a text in place', () => {
  it('commits the typed text, as one line and within the limit', () => {
    const c = canvas();
    expect(commitText(c, 'text-1', 'New\ntext').objects[0]).toMatchObject({ text: 'New text' });
    expect((commitText(c, 'text-1', 'x'.repeat(500)).objects[0] as { text: string }).text).toHaveLength(200);
    expect(commitText(c, 'sig', 'x').objects[2]).toBe(c.objects[2]);
  });
  it('starts from the stored text with its tokens, and has none for another kind', () => {
    const c = commitText(canvas(), 'text-1', 'Report {flow}');
    expect(textOf(c, 'text-1')).toBe('Report {flow}');
    expect(textOf(c, 'table')).toBeNull();
    expect(textOf(c, 'nope')).toBeNull();
  });
});
