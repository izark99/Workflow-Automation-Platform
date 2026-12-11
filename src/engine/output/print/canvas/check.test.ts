import { describe, expect, it } from 'vitest';
import { PrintSettingsError, parsePrintSettings } from '../settings';
import { printTokenProblems, resolvedTexts } from '../tokens';
import { base64Bytes, canvasImageCount, checkCanvas } from './check';
import { CANVAS_LIMITS } from './types';

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const table = { id: 'table', kind: 'table', col: 1, row: 4 };
const text = (id: string, over: Record<string, unknown> = {}): Record<string, unknown> => ({ id, kind: 'text', mode: 'first', col: 1, cols: 3, row: 1, rows: 1, text: id, ...over });
const sign = (id: string, over: Record<string, unknown> = {}): Record<string, unknown> => ({ id, kind: 'signatures', mode: 'follows', col: 1, cols: 4, row: 8, rows: 6, signers: [{ title: 'A' }, { title: 'B' }], ...over });
const image = (id: string, over: Record<string, unknown> = {}): Record<string, unknown> => ({ id, kind: 'image', mode: 'first', col: 1, row: 1, width: 100, height: 40, type: 'image/png', data: PNG, ...over });
const canvas = (...objects: unknown[]): unknown => ({ objects: [table, ...objects] });
const paths = (raw: unknown): string[] => checkCanvas(raw).problems.map((p) => p.path);

describe('the canvas that is valid', () => {
  it('reads every kind and fills the defaults', () => {
    const r = checkCanvas(canvas(text('t'), sign('s'), { id: 'n', kind: 'pageNumbers', mode: 'every' }, image('i')));
    expect(r.problems).toEqual([]);
    const o = r.canvas!.objects;
    expect(o[0]).toEqual({ id: 'table', kind: 'table', mode: 'first', col: 1, row: 4, repeatHeader: true });
    expect(o[1]).toMatchObject({ kind: 'text', align: 'left', bold: false, size: 'normal' });
    expect(o[2]).toMatchObject({ kind: 'signatures', signers: [{ title: 'A', line: '(Ký, ghi rõ họ tên)', name: '' }, { title: 'B' }] });
    expect(o[3]).toMatchObject({ kind: 'pageNumbers', align: 'center' });
    expect(o[4]).toMatchObject({ kind: 'image', offsetX: 0, offsetY: 0, keepShape: true, alt: '' });
    expect(canvasImageCount(r.canvas!)).toBe(1);
  });
  it('lets an image cover the cells of another object, and a text box below the table with any mode', () => {
    expect(paths(canvas(text('t', { row: 6, cols: 4, mode: 'last' }), image('i', { row: 6, mode: 'every' })))).toEqual([]);
  });
  it('accepts an every-page band above the table with a first-page object above it', () => {
    expect(paths(canvas(text('a', { row: 1, mode: 'first' }), text('b', { row: 3, mode: 'every' })))).toEqual([]);
  });
});

describe('every problem has its position and says what to do', () => {
  it('the canvas is not an object, has no list, has an unknown key', () => {
    expect(checkCanvas('x').problems[0]).toMatchObject({ path: '' });
    expect(paths({ objects: 3 })).toEqual(['objects']);
    expect(paths({ objects: [table], extra: 1 })).toEqual(['extra']);
  });
  it('an object that is not an object, has no kind, an unknown kind, or an unknown key', () => {
    expect(paths({ objects: [table, 3] })).toEqual(['objects[1]']);
    expect(paths(canvas({ id: 'x' }))).toContain('objects[1].kind');
    expect(paths(canvas({ id: 'x', kind: 'circle' }))).toContain('objects[1].kind');
    expect(paths(canvas(text('t', { colour: 'red' })))).toEqual(['objects[1].colour']);
  });
  it('the id: missing, bad characters, too long, repeated', () => {
    expect(paths(canvas(text('')))).toContain('objects[1].id');
    expect(paths(canvas(text('a b')))).toContain('objects[1].id');
    expect(paths(canvas(text('x'.repeat(41))))).toContain('objects[1].id');
    expect(paths(canvas(text('a'), text('a', { row: 2 })))).toEqual(['objects[2].id']);
  });
  it('the range: not a whole number, out of the grid, ends past the grid', () => {
    expect(paths(canvas(text('t', { col: 0 })))).toEqual(['objects[1].col']);
    expect(paths(canvas(text('t', { cols: 1.5 })))).toEqual(['objects[1].cols']);
    expect(paths(canvas(text('t', { row: 1, rows: 401 })))).toContain('objects[1].rows');
    expect(paths(canvas(text('t', { col: 59, cols: 3 })))).toEqual(['objects[1].cols']);
    expect(checkCanvas(canvas(text('t', { col: 59, cols: 3 }))).problems[0]!.message).toMatch(/last column is 60.*narrower/);
  });
  it('the mode and the properties of a text box', () => {
    expect(paths(canvas(text('t', { mode: 'sometimes' })))).toEqual(['objects[1].mode']);
    expect(paths(canvas(text('t', { text: 'x'.repeat(201) })))).toEqual(['objects[1].text']);
    expect(paths(canvas(text('t', { align: 'middle', size: 'huge', bold: 'yes' })))).toEqual(['objects[1].align', 'objects[1].bold', 'objects[1].size']);
  });
  it('the signatures: no signer, too many, fewer columns than signers, too few rows, a name needs one row more', () => {
    expect(paths(canvas(sign('s', { signers: [] })))).toEqual(['objects[1].signers']);
    expect(paths(canvas(sign('s', { signers: Array.from({ length: 6 }, () => ({ title: 'x' })), cols: 6 })))).toEqual(['objects[1].signers']);
    expect(paths(canvas(sign('s', { cols: 1 })))).toEqual(['objects[1].cols']);
    expect(paths(canvas(sign('s', { rows: 5 })))).toEqual(['objects[1].rows']);
    expect(paths(canvas(sign('s', { signers: [{ title: 'A', name: 'N' }] })))).toEqual(['objects[1].rows']);
    expect(paths(canvas(sign('s', { signers: [{ title: 'A', name: 'N' }], rows: 7 })))).toEqual([]);
    expect(paths(canvas(sign('s', { signers: [{ title: 'x'.repeat(201) }] })))).toEqual(['objects[1].signers[0].title']);
    expect(paths(canvas(sign('s', { signers: [3] })))).toEqual(['objects[1].signers[0]']);
  });
  it('the table: exactly one', () => {
    expect(paths({ objects: [] })).toEqual(['objects']);
    expect(paths({ objects: [table, { ...table, id: 't2' }] })).toEqual(['objects[1]']);
    expect(paths({ objects: [{ ...table, row: 0 }] })).toEqual(['objects[0].row']);
  });
  it('the page numbers: one for each mode', () => {
    const n = (id: string, mode: string): unknown => ({ id, kind: 'pageNumbers', mode });
    expect(paths(canvas(n('a', 'every'), n('b', 'first'), n('c', 'last')))).toEqual([]);
    expect(paths(canvas(n('a', 'every'), n('b', 'every')))).toEqual(['objects[2].mode']);
  });
});

describe('the images', () => {
  it('a type, base64 text, a size and a count', () => {
    expect(paths(canvas(image('i', { type: 'image/svg+xml' })))).toEqual(['objects[1].type']);
    expect(paths(canvas(image('i', { data: '' })))).toEqual(['objects[1].data']);
    expect(paths(canvas(image('i', { data: 'not base64!' })))).toEqual(['objects[1].data']);
    expect(paths(canvas(image('i', { width: 0 })))).toEqual(['objects[1].width']);
    expect(paths(canvas(image('i', { height: 2001 })))).toEqual(['objects[1].height']);
    expect(paths(canvas(image('a'), image('b'), image('c'), image('d')))).toEqual(['objects[4]']);
  });
  it('a file above 200 KB is refused with its size and what to do', () => {
    const big = 'A'.repeat(Math.ceil(((CANVAS_LIMITS.imageBytes + 1000) * 4) / 3 / 4) * 4);
    const r = checkCanvas(canvas(image('i', { data: big })));
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]).toMatchObject({ path: 'objects[1].data' });
    expect(r.problems[0]!.message).toMatch(/KB; the largest image is 200 KB\. Choose a smaller picture/);
  });
  it('measures base64 in bytes', () => {
    expect(base64Bytes(PNG)).toBe(70);
    expect(base64Bytes('AAAA')).toBe(3);
    expect(base64Bytes('AA==')).toBe(1);
  });
});

describe('where an object meets the table and the other objects', () => {
  it('refuses an object that covers the first row of the table', () => {
    expect(paths(canvas(text('t', { row: 3, rows: 2 })))).toEqual(['objects[1].row']);
    expect(paths(canvas(image('i', { row: 4 })))).toEqual(['objects[1].row']);
  });
  it('refuses last and follows above the table, and an image above the table that repeats', () => {
    expect(paths(canvas(text('t', { row: 1, mode: 'last' })))).toEqual(['objects[1].mode']);
    expect(paths(canvas(text('t', { row: 1, mode: 'follows' })))).toEqual(['objects[1].mode']);
    expect(paths(canvas(image('i', { row: 1, mode: 'every' })))).toEqual(['objects[1].mode']);
  });
  it('refuses a first-page object inside the band that repeats', () => {
    expect(paths(canvas(text('a', { row: 2, mode: 'every' }), text('b', { row: 3, mode: 'first' })))).toEqual(['objects[2].row']);
    expect(paths(canvas(text('a', { row: 2, mode: 'every', rows: 2 }), text('b', { row: 1, col: 4, mode: 'first', rows: 2 })))).toEqual(['objects[2].row']);
  });
  it('refuses two objects that hold the same cell, whatever their modes; an image and the page numbers are exempt', () => {
    expect(paths(canvas(text('a', { row: 6, cols: 3 }), text('b', { row: 6, col: 3, mode: 'last' })))).toEqual(['objects[2]']);
    expect(checkCanvas(canvas(text('a', { row: 6, cols: 3 }), text('b', { row: 6, col: 3 }))).problems[0]!.message).toMatch(/"a" \(objects\[1\]\)/);
    expect(paths(canvas(text('a', { row: 6 }), text('b', { row: 7 }), image('i', { row: 6 })))).toEqual([]);
  });
  it('does not check the placement of objects that have a problem of their own', () => {
    expect(paths(canvas(text('a', { row: 3, rows: 2, cols: 0 })))).toEqual(['objects[1].cols']);
  });
});

describe('the canvas in the print layout', () => {
  const layout = (c: unknown): Record<string, unknown> => ({ enabled: true, canvas: c });
  it('a layout without a canvas has none, and one with a canvas keeps it', () => {
    expect('canvas' in parsePrintSettings({ enabled: true })).toBe(false);
    expect(parsePrintSettings(layout(canvas(text('t')))).canvas!.objects).toHaveLength(2);
  });
  it('an invalid canvas stops with every position', () => {
    try {
      parsePrintSettings(layout(canvas(text('t', { cols: 0 }), text('u', { rows: 0 }))));
      throw new Error('no error');
    } catch (e) {
      expect(e).toBeInstanceOf(PrintSettingsError);
      expect((e as Error).message).toContain('objects[1].cols');
      expect((e as Error).message).toContain('objects[2].rows');
    }
  });
  it('the tokens of the objects are checked and replaced', () => {
    const print = parsePrintSettings(layout(canvas(text('t', { text: 'Tháng {month_year} {param:p} {nope}' }), sign('s', { signers: [{ title: '{param:q}' }, { title: 'B' }] }))));
    const problems = printTokenProblems(print, ['p']);
    expect(problems.map((p) => [p.kind, p.token, p.where])).toEqual([
      ['unknown', '{nope}', 'object 2: the text'],
      ['param', '{param:q}', 'object 3, signer 1: the title'],
    ]);
    const r = resolvedTexts(print, { effectiveDate: '2026-09-30', runDate: '2026-10-05', flow: 'F', rows: 1, params: { p: 'P1' } });
    expect(r.canvas!.objects[1]).toMatchObject({ text: 'Tháng 09/2026 P1 {nope}' });
  });
});
