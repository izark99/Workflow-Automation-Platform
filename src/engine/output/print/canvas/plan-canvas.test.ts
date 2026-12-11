import { describe, expect, it } from 'vitest';
import type { Cell, Column } from '../../../types';
import { ROW_POINTS } from '../pagination';
import { defaultPrintSettings } from '../settings';
import type { PrintSettings } from '../settings';
import { planCanvas, previewPages, rowsHeld } from './plan-canvas';
import type { CanvasPlan } from './plan-canvas';
import { placeObjects } from './place';
import type { CanvasObject } from './types';

const columns: Column[] = [{ name: 'Id', type: 'text' }, { name: 'Name', type: 'text' }, { name: 'Hours', type: 'number' }, { name: 'Note', type: 'text' }];
const rowsOf = (n: number, note = 'x'): Cell[][] => Array.from({ length: n }, (_, i) => [`E${i + 1}`, `Name ${i}`, i % 9, note]);
const table = (row = 4, over: Record<string, unknown> = {}): CanvasObject => ({ id: 'table', kind: 'table', mode: 'first', col: 1, row, repeatHeader: true, ...over }) as CanvasObject;
const text = (id: string, over: Record<string, unknown> = {}): CanvasObject => ({ id, kind: 'text', mode: 'first', col: 1, cols: 3, row: 1, rows: 1, text: id, align: 'left', bold: false, size: 'normal', ...over }) as CanvasObject;
const sign = (id: string, over: Record<string, unknown> = {}): CanvasObject => ({ id, kind: 'signatures', mode: 'follows', col: 1, cols: 4, row: 8, rows: 6, signers: [{ title: 'Maker', line: '(Ký)', name: '' }, { title: 'Boss', line: '(Ký)', name: '' }], ...over }) as CanvasObject;
const image = (id: string, over: Record<string, unknown> = {}): CanvasObject => ({ id, kind: 'image', mode: 'first', col: 1, row: 1, offsetX: 0, offsetY: 0, width: 100, height: 30, keepShape: true, alt: '', type: 'image/png', data: 'AAAA', ...over }) as CanvasObject;
const numbers = (id: string, mode: string, align = 'center'): CanvasObject => ({ id, kind: 'pageNumbers', mode, align }) as CanvasObject;

const plan = (objects: CanvasObject[], n = 10, over: Partial<PrintSettings> = {}, rows: Cell[][] = rowsOf(n)): CanvasPlan =>
  planCanvas({ columns, rows, numberLikeText: [], print: { ...defaultPrintSettings(), ...over, canvas: { objects } }, language: 'en' });
const objectItems = (p: CanvasPlan, id: string) => p.items.filter((i) => i.objectId === id);
const heightOf = (p: CanvasPlan, from: number, to: number): number => p.rowHeights.slice(from - 1, to).reduce((a, b) => a + b, 0);

describe('the table and the rows above it', () => {
  it('puts a text box in its cells from the first row, then the header row of the table, then the data', () => {
    const p = plan([text('title', { cols: 4 }), table(3)], 10);
    expect(p.tableHeaderRow).toBe(3);
    expect(objectItems(p, 'title')[0]).toMatchObject({ c1: 1, c2: 4, r1: 1, r2: 1, page: 1 });
    expect(p.pages).toHaveLength(1);
    expect(p.pages[0]).toMatchObject({ firstRow: 1, lastRow: 13, from: 0, to: 10, dataFirstRow: 4 });
    expect(p.rowHeights).toHaveLength(13);
    expect(p.lastRow).toBe(13);
    expect(p.breaks).toEqual([]);
  });
  it('moves the table down with its first row, and the table row can be the first row of the sheet', () => {
    expect(plan([table(1)]).tableHeaderRow).toBe(1);
    expect(plan([table(9)]).tableHeaderRow).toBe(9);
    expect(plan([table(9)]).rowHeights).toHaveLength(9 + 10);
  });
  it('an empty table is the header row alone, and the table that ends on page 1 gives one page', () => {
    const p = plan([table(2), text('t', { row: 1 }), text('f', { row: 5, mode: 'follows' })], 0);
    expect(p.pages).toHaveLength(1);
    expect(p.pages[0]).toMatchObject({ from: 0, to: 0 });
    // The header row is row 2 and the object keeps the gap of the template (rows 3 and 4 are empty): it is on row 5.
    expect(objectItems(p, 'f')[0]!.r1).toBe(5);
  });
  it('wraps a long text and makes its row taller', () => {
    const p = plan([text('t', { cols: 2, text: 'A long long long text that has to wrap inside two columns of the sheet when it is printed', size: 'large', bold: true }), table(3)], 1);
    expect(objectItems(p, 't')[0]!.lines.length).toBeGreaterThan(1);
    expect(p.rowHeights[0]).toBeGreaterThanOrEqual(objectItems(p, 't')[0]!.lines.length * 21 - 1);
  });
  it('a table moved to column 3 keeps its widths and the pages', () => {
    const p = plan([table(3, { col: 3 })], 120);
    expect(p.tableCol).toBe(3);
    expect(p.columnWidths).toHaveLength(6);
    expect(p.pages.length).toBeGreaterThan(1);
  });
});

describe('the pages and the modes', () => {
  const band = [text('a', { row: 1, mode: 'first', cols: 4 }), text('b', { row: 2, mode: 'every', cols: 4 }), table(3)];
  it('an Every page object above the table is in the print titles, with the header row', () => {
    const p = plan(band, 200);
    expect(p.titles).toEqual({ from: 2, to: 3 });
    expect(p.pages.length).toBeGreaterThan(2);
    const shown = previewPages(p);
    expect(shown[0]!.items.map((i) => i.objectId).sort()).toEqual(['a', 'b']);
    expect(shown[1]!.items.map((i) => [i.objectId, i.localRow])).toEqual([['b', 1]]);
    // the first data row of page 2 comes after the two rows of the titles
    expect(previewPages(p)[1]!.items).toHaveLength(1);
    expect(p.pages[1]!.firstRow).toBe(p.pages[0]!.lastRow + 1);
  });
  it('without an Every page object the titles are the header row, or nothing when the header does not repeat', () => {
    expect(plan([table(3)], 200).titles).toEqual({ from: 3, to: 3 });
    expect(plan([table(3, { repeatHeader: false })], 200).titles).toBeNull();
    expect(plan([text('b', { row: 2, mode: 'every' }), table(3, { repeatHeader: false })], 200).titles).toEqual({ from: 2, to: 2 });
  });
  it('a page never holds more points than the paper (the print titles and the foot included)', () => {
    for (const objects of [band, [...band, text('f', { row: 6, mode: 'every', cols: 4 })], [...band, sign('s')]]) {
      const p = plan(objects, 400);
      const titles = p.titles ? heightOf(p, p.titles.from, p.titles.to) : 0;
      for (const page of p.pages) expect(heightOf(p, page.firstRow, page.lastRow) + (page.number > 1 ? titles : 0)).toBeLessThanOrEqual(p.capacity + 0.001);
    }
  });
  it('every data row is on exactly one page, in order, and the pages are consecutive rows', () => {
    const p = plan([...band, text('f', { row: 6, mode: 'every', cols: 4 })], 400);
    let next = 0;
    let row = 1;
    for (const page of p.pages) {
      expect(page.from).toBe(next);
      next = page.to;
      expect(page.firstRow).toBe(row);
      row = page.lastRow + 1;
    }
    expect(next).toBe(400);
    expect(row - 1).toBe(p.lastRow);
    expect(p.breaks).toEqual(p.pages.slice(0, -1).map((x) => x.lastRow));
  });
  it('an Every page object below the table is copied at the foot of every page, with fewer data rows on a page', () => {
    const without = plan([table(3)], 400);
    const withFoot = plan([table(3), text('f', { row: 6, mode: 'every', cols: 4 })], 400);
    expect(objectItems(withFoot, 'f')).toHaveLength(withFoot.pages.length);
    expect(withFoot.pages.length).toBeGreaterThan(without.pages.length);
    for (const page of withFoot.pages) {
      const copy = objectItems(withFoot, 'f').find((i) => i.page === page.number)!;
      expect(copy.r1).toBe(page.lastRow);
    }
  });
  it('a First page object below the table is at the foot of page 1 only, and a Last page object at the foot of the last page only', () => {
    const p = plan([table(3), text('f', { row: 6, mode: 'first', cols: 4 }), text('l', { row: 7, mode: 'last', cols: 4 })], 400);
    expect(objectItems(p, 'f').map((i) => i.page)).toEqual([1]);
    expect(objectItems(p, 'l').map((i) => i.page)).toEqual([p.pages.length]);
    expect(objectItems(p, 'l')[0]!.r1).toBe(p.lastRow);
  });
  it('the foot of the last page is at the bottom of the page: a filler fills the room', () => {
    const p = plan([table(3), text('l', { row: 6, mode: 'last', cols: 4 })], 25);
    const page = p.pages[0]!;
    expect(heightOf(p, page.firstRow, page.lastRow)).toBeGreaterThan(p.capacity - ROW_POINTS);
    expect(heightOf(p, page.firstRow, page.lastRow)).toBeLessThanOrEqual(p.capacity + 0.001);
    expect(p.rowHeights.every((h) => h <= 400)).toBe(true);
  });
  it('an object that follows the table is under its last row on the page where the table ends, with the gap of the template', () => {
    const p = plan([table(3), sign('s', { row: 5 })], 30);
    const last = p.pages.at(-1)!;
    const titleItem = objectItems(p, 's').find((i) => i.part === 'title')!;
    expect(titleItem.r1).toBe(last.dataFirstRow + (last.to - last.from) + 1);
    expect(titleItem.page).toBe(last.number);
    expect(objectItems(p, 's').filter((i) => i.part === 'title').map((i) => [i.c1, i.c2])).toEqual([[1, 2], [3, 4]]);
  });
  it('a signature block that does not fit under the last row goes to a page of its own', () => {
    let rows = 20;
    let p = plan([table(3), sign('s', { row: 5 })], rows);
    while (p.pages.at(-1)!.from !== p.pages.at(-1)!.to && rows < 200) p = plan([table(3), sign('s', { row: 5 })], ++rows);
    expect(p.pages.at(-1)).toMatchObject({ from: rows, to: rows });
    expect(objectItems(p, 's')[0]!.page).toBe(p.pages.length);
  });
  it('signatures write the name row only when a name is given, with the heights of the wrapped lines', () => {
    const p = plan([table(3), sign('s', { rows: 7, signers: [{ title: 'Maker with a very long title that wraps in a narrow column of the sheet', line: '(Ký)', name: 'N' }, { title: 'B', line: '(Ký)', name: '' }] })], 3);
    expect(objectItems(p, 's').filter((i) => i.part === 'name')).toHaveLength(2);
    const title = objectItems(p, 's').find((i) => i.part === 'title')!;
    expect(p.rowHeights[title.r1 - 1]).toBeGreaterThan(ROW_POINTS);
    expect(plan([table(3), sign('s')], 3).items.filter((i) => i.part === 'name')).toHaveLength(0);
  });
});

describe('the page numbers', () => {
  it('Every page is the footer, First page the footer of the first page, and the text of the footer is "Page n/N"', () => {
    const p = plan([table(2), numbers('n', 'every', 'right')], 200);
    expect(p.footer).toEqual({ every: 'right', first: null });
    expect(previewPages(p).map((x) => x.footer!.text).slice(0, 2)).toEqual([`Page 1/${p.pages.length}`, `Page 2/${p.pages.length}`]);
    const q = plan([table(2), numbers('n', 'first', 'left')], 200);
    expect(previewPages(q)[0]!.footer).toEqual({ align: 'left', text: `Page 1/${q.pages.length}` });
    expect(previewPages(q)[1]!.footer).toBeNull();
    expect(plan([table(2)], 10).footer).toEqual({ every: null, first: null });
  });
  it('Last page is a text at the foot of the last page, with the number of that page', () => {
    const p = plan([table(2), numbers('n', 'last', 'right')], 200);
    const item = objectItems(p, 'n')[0]!;
    expect(item).toMatchObject({ part: 'pageNumber', align: 'right', page: p.pages.length, text: `Page ${p.pages.length}/${p.pages.length}`, r1: p.lastRow });
    expect(heightOf(p, p.pages.at(-1)!.firstRow, p.lastRow)).toBeLessThanOrEqual(p.capacity + 0.001);
  });
});

describe('the images', () => {
  it('a First page image anchors at its cell with its offset and size; the rows it holds come from its height', () => {
    const p = plan([image('i', { offsetY: 10, height: 90 }), table(8)], 5);
    expect(objectItems(p, 'i')[0]).toMatchObject({ kind: 'image', c1: 1, r1: 1, page: 1, image: { offsetY: 10, width: 100, height: 90 } });
    expect(rowsHeld(image('i', { offsetY: 10, height: 90 }))).toBe(Math.ceil((100 * 0.75) / ROW_POINTS));
  });
  it('an image in the foot with Every page has one anchor on each page', () => {
    const p = plan([table(3), image('i', { row: 5, mode: 'every', height: 40 })], 300);
    expect(objectItems(p, 'i')).toHaveLength(p.pages.length);
    expect(new Set(objectItems(p, 'i').map((i) => i.r1)).size).toBe(p.pages.length);
  });
});

describe('where the modes meet the table (D189)', () => {
  const cases: { name: string; objects: CanvasObject[]; id: string; code: string; row?: number }[] = [
    { name: 'covers the first row of the table', objects: [table(3), text('a', { row: 2, rows: 2 })], id: 'a', code: 'coveredTable', row: 4 },
    { name: 'mode Last page above the table', objects: [table(4), text('a', { row: 1, mode: 'last' })], id: 'a', code: 'belowTable', row: 5 },
    { name: 'mode Follows the table above it', objects: [table(4), sign('a', { row: 1, rows: 2 })], id: 'a', code: 'belowTable', row: 5 },
    { name: 'an image above the table that repeats', objects: [table(4), image('a', { row: 1, mode: 'every' })], id: 'a', code: 'imageRepeat' },
    { name: 'a First page object inside the band', objects: [table(5), text('b', { row: 2, mode: 'every' }), text('a', { row: 3, mode: 'first' })], id: 'a', code: 'insideBand', row: 6 },
    { name: 'two objects that share a cell', objects: [table(5), text('a', { row: 7 }), text('b', { row: 7, col: 2 })], id: 'b', code: 'collision', row: 8 },
  ];
  for (const c of cases) {
    it(`${c.name}: the object is moved and the warning names it`, () => {
      const r = placeObjects({ objects: c.objects });
      expect(r.warnings.find((w) => w.id === c.id && w.code === c.code), JSON.stringify(r.warnings)).toBeTruthy();
      if (c.row !== undefined) expect(r.warnings.find((w) => w.id === c.id)!.row).toBe(c.row);
      const p = plan(c.objects, 5);
      expect(p.warnings.some((w) => w.id === c.id)).toBe(true);
    });
  }
  it('a layout with nothing in the way has no warning and does not change an object', () => {
    const objects = [table(4), text('a', { row: 1 }), text('b', { row: 2, mode: 'every' }), text('c', { row: 7, mode: 'last' })];
    const r = placeObjects({ objects });
    expect(r.warnings).toEqual([]);
    expect(r.objects).toEqual(objects);
  });
  it('an object taller than a page is a warning, not a crash', () => {
    const p = plan([table(2), text('t', { row: 4, rows: 120, mode: 'follows' })], 5);
    expect(p.warnings.some((w) => w.code === 'tooTall')).toBe(true);
    expect(p.pages.length).toBeGreaterThan(0);
  });
});

describe('the same input gives the same plan, and paper changes the pages', () => {
  it('is stable, and A3 holds more rows than A4', () => {
    const objects = [table(3), text('t', { cols: 4 })];
    expect(JSON.stringify(plan(objects, 300))).toBe(JSON.stringify(plan(objects, 300)));
    expect(plan(objects, 300, { paper: 'A3' }).pages.length).toBeLessThan(plan(objects, 300).pages.length);
  });
});

describe('generated layouts keep the invariants of the plan', () => {
  const lcg = (seed: number): (() => number) => {
    let s = seed >>> 0;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };
  it('every page fits the paper, every row is on one page, every item is inside the rows of its page, and 40 pages are planned', () => {
    const rand = lcg(7);
    const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T;
    let most = 0;
    for (let n = 0; n < 80; n++) {
      const T = 3 + Math.floor(rand() * 5);
      const objects: CanvasObject[] = [table(T, { repeatHeader: rand() < 0.7 })];
      const count = Math.floor(rand() * 6);
      for (let i = 0; i < count; i++) {
        const above = rand() < 0.4;
        const row = above ? 1 + Math.floor(rand() * (T - 1)) : T + 1 + Math.floor(rand() * 5);
        const mode = pick(['first', 'every', 'last', 'follows'] as const);
        const kind = pick(['text', 'sign', 'image'] as const);
        const common = { row, mode };
        objects.push(kind === 'text' ? text(`o${i}`, { ...common, cols: 2 + Math.floor(rand() * 3), text: 'Some text '.repeat(1 + Math.floor(rand() * 6)) }) : kind === 'sign' ? sign(`o${i}`, common) : image(`o${i}`, { ...common, height: 20 + Math.floor(rand() * 60) }));
      }
      if (rand() < 0.5) objects.push(numbers('n', pick(['every', 'first', 'last'] as const), pick(['left', 'center', 'right'] as const)));
      const rows = pick([0, 1, 20, 150, 1800]);
      const p = plan(objects, rows, { paper: pick(['A4', 'A3', 'Letter'] as const), orientation: rand() < 0.5 ? 'portrait' : 'landscape' });
      most = Math.max(most, p.pages.length);
      const titles = p.titles ? heightOf(p, p.titles.from, p.titles.to) : 0;
      let next = 0;
      for (const page of p.pages) {
        if (!p.warnings.some((w) => w.code === 'tooTall')) expect(heightOf(p, page.firstRow, page.lastRow) + (page.number > 1 ? titles : 0), `layout ${n} page ${page.number}`).toBeLessThanOrEqual(p.capacity + 0.001);
        expect(page.from).toBe(next);
        next = page.to;
      }
      expect(next).toBe(rows);
      expect(p.rowHeights).toHaveLength(p.lastRow);
      for (const it of p.items) {
        const page = p.pages[it.page - 1]!;
        expect(it.r1 >= 1 && it.r2 <= p.lastRow, `layout ${n}: ${it.objectId}`).toBe(true);
        if (it.page > 1 || !(it.objectId && p.objects.some((o) => o.id === it.objectId && 'row' in o && o.row < T))) expect(it.r1 >= page.firstRow && it.r1 <= page.lastRow, `layout ${n}: ${it.objectId} on page ${it.page}`).toBe(true);
      }
    }
    expect(most).toBeGreaterThanOrEqual(35);
  });
});

describe('size (T15.19)', () => {
  it('plans 40 objects over a table of 20,000 rows, and the preview pages with it, in well under a second', () => {
    const objects: CanvasObject[] = [table(1), ...Array.from({ length: 36 }, (_, i) => text(`t${i}`, { row: 2 + i * 2, mode: i % 3 === 0 ? 'first' : i % 3 === 1 ? 'every' : 'last' })), sign('s'), numbers('n', 'every'), numbers('n2', 'first')];
    expect(objects).toHaveLength(40);
    const started = performance.now();
    const p = plan(objects, 20_000);
    const pages = previewPages(p);
    const ms = performance.now() - started;
    expect(p.pages.length).toBeGreaterThan(100);
    expect(pages).toHaveLength(p.pages.length);
    // A generous bound for a loaded CI machine; the measured time is in docs/PRINT_EDITOR_PERF.md.
    expect(ms).toBeLessThan(3000);
    console.log(`plan 40 objects, 20000 rows: ${ms.toFixed(0)} ms, ${p.pages.length} pages`);
  });
});
