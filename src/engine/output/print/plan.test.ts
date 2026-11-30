import { describe, expect, it } from 'vitest';
import type { Cell, Column } from '../../types';
import { displayText, planPrint, planRowCells, signerGroups, wrapsText, EXTRA_COLUMN_WIDTH, MAX_COLUMN_WIDTH, MIN_COLUMN_WIDTH } from './plan';
import type { PlanInput } from './plan';
import { defaultPrintSettings } from './settings';
import type { PrintSettings } from './settings';

const text = (name: string): Column => ({ name, type: 'text' });
const columns: Column[] = [text('Id'), text('Name')];
const rowsOf = (n: number, note = 'x'): Cell[][] => Array.from({ length: n }, (_, i) => [`E${i + 1}`, note]);
const signers = [{ title: 'Maker', line: '(Ký)', name: '' }, { title: 'Boss', line: '(Ký)', name: 'Bình' }];
const withBlock = (over: Partial<PrintSettings> = {}): PrintSettings => ({ ...defaultPrintSettings(), dateLine: 'Ngày 5', signers, ...over });
const plan = (rows: Cell[][], print: PrintSettings = defaultPrintSettings(), cols: Column[] = columns) => planPrint({ columns: cols, rows, numberLikeText: [], print } satisfies PlanInput);

describe('what a cell shows', () => {
  const n = new Set<string>();
  it('is a date as dd/mm/yyyy, a number as it is, a boolean as TRUE or FALSE, blank as nothing, and text as it is', () => {
    expect(displayText('2026-09-30', { name: 'd', type: 'date' }, n)).toBe('30/09/2026');
    expect(displayText(8.5, { name: 'n', type: 'number' }, n)).toBe('8.5');
    expect(displayText(true, { name: 'b', type: 'boolean' }, n)).toBe('TRUE');
    expect(displayText(false, { name: 'b', type: 'boolean' }, n)).toBe('FALSE');
    expect(displayText(null, text('t'), n)).toBe('');
    expect(displayText('007', text('t'), n)).toBe('007');
    expect(displayText('12', text('t'), new Set(['t']))).toBe('12');
  });
  it('wraps text only: a number, a date, a boolean, a blank and number-like text stay on one line', () => {
    expect(wrapsText('a long text', text('t'), n)).toBe(true);
    expect(wrapsText(5, { name: 'n', type: 'number' }, n)).toBe(false);
    expect(wrapsText('2026-01-01', { name: 'd', type: 'date' }, n)).toBe(false);
    expect(wrapsText('', text('t'), n)).toBe(false);
    expect(wrapsText('12', text('t'), new Set(['t']))).toBe(false);
  });
});

describe('the columns of the plan', () => {
  it('are as wide as their content, at least 8 and at most 50 characters, and the block adds columns of 12 when the table is narrower than the signers', () => {
    const p = plan(rowsOf(3, 'a'.repeat(80)), withBlock({ signers: [...signers, ...signers, ...signers] }));
    expect(p.columnWidths[0]).toBe(MIN_COLUMN_WIDTH);
    expect(p.columnWidths[1]).toBe(MAX_COLUMN_WIDTH);
    expect(p.columnWidths).toHaveLength(6);
    expect(p.columnWidths.slice(2)).toEqual([EXTRA_COLUMN_WIDTH, EXTRA_COLUMN_WIDTH, EXTRA_COLUMN_WIDTH, EXTRA_COLUMN_WIDTH]);
  });
  it('cut the signers in equal groups, the first groups take what is left over', () => {
    expect(signerGroups(7, 3)).toEqual([{ from: 1, to: 3 }, { from: 4, to: 5 }, { from: 6, to: 7 }]);
  });
});

describe('the heights of the rows', () => {
  it('are one line for text that fits, and a line more for each line that a long text wraps to', () => {
    const p = plan([['a', 'short'], ['b', 'a long note that has to wrap inside its cell, again and again and again, many more words than one line takes up'], ['c', 'x\ny\nz']]);
    expect(p.rowHeights[0]).toBe(15);
    expect(p.rowHeights[1]!).toBeGreaterThanOrEqual(30);
    expect(p.rowHeights[1]! % 15).toBe(0);
    expect(p.rowHeights[2]).toBe(45);
  });
  it('are from the header lines: 15, 21 and 27 points a line, more when a line wraps, and one blank row of 15 under them', () => {
    const lines = [{ text: 'Title', align: 'center' as const, bold: true, size: 'xlarge' as const }, { text: 'T'.repeat(300), align: 'left' as const, bold: false, size: 'normal' as const }];
    const p = plan(rowsOf(2), { ...defaultPrintSettings(), header: lines });
    expect(p.headerLines[0]!.height).toBe(27);
    expect(p.headerLines[1]!.lines.length).toBeGreaterThan(1);
    expect(p.headerLines[1]!.height).toBe(p.headerLines[1]!.lines.length * 15);
    expect(p.sheet).toMatchObject({ headerLines: 2, tableHeader: 4, firstData: 5, lastTable: 6, lastRow: 6, gap: null, blockStart: null });
  });
  it('are from the header row of the table: a long column name wraps it', () => {
    const p = plan(rowsOf(1), defaultPrintSettings(), [text('A very long column name that wraps in its header cell because it is long'), text('B')]);
    expect(p.tableHeaderHeight).toBeGreaterThan(15);
  });
});

describe('the scale', () => {
  it('is 100 when the columns fit one page wide, a whole percent below it when they do not, and never below 10', () => {
    expect(plan(rowsOf(3)).scale).toBe(100);
    const many = Array.from({ length: 30 }, (_, i) => text(`Column number ${i}`));
    const p = plan([many.map((c) => `${c.name} value`)], defaultPrintSettings(), many);
    expect(p.scale).toBeLessThan(100);
    expect(Number.isInteger(p.scale)).toBe(true);
    expect(p.scale).toBeGreaterThanOrEqual(10);
    const huge = Array.from({ length: 200 }, (_, i) => text(`Column number ${i} with a long name`));
    expect(plan([], defaultPrintSettings(), huge).scale).toBe(10);
  });
  it('is 100 without fit to width, and then more pages across when the columns do not fit, in the order of Excel: down, then over', () => {
    const many = Array.from({ length: 12 }, (_, i) => text(`Column number ${i}`));
    const rows = Array.from({ length: 5 }, () => many.map((c) => `${c.name} value`));
    const p = plan(rows, { ...defaultPrintSettings(), fitWidth: false }, many);
    expect(p.scale).toBe(100);
    expect(p.widthOverflow).toBe(true);
    const groups = [...new Set(p.pages.map((x) => `${x.columns.from}-${x.columns.to}`))];
    expect(groups.length).toBeGreaterThan(1);
    expect(p.pages.map((x) => x.number)).toEqual(p.pages.map((_, i) => i + 1));
    expect(p.pages[0]!.columns.from).toBe(0);
    expect(p.pages.at(-1)!.columns.to).toBe(12);
    // Each group is one column of pages that goes down the rows.
    expect(p.pages.filter((x) => x.columns.from === 0).length).toBe(p.pages.length / groups.length);
  });
  it('shrinks the page to the paper: landscape and A3 give a larger scale than A4 portrait for the same columns', () => {
    const many = Array.from({ length: 14 }, (_, i) => text(`Column number ${i}`));
    const rows = [many.map((c) => `${c.name} value`)];
    const a4 = plan(rows, defaultPrintSettings(), many).scale;
    expect(plan(rows, { ...defaultPrintSettings(), orientation: 'landscape' }, many).scale).toBeGreaterThan(a4);
    expect(plan(rows, { ...defaultPrintSettings(), paper: 'A3' }, many).scale).toBeGreaterThan(a4);
  });
});

describe('the pages', () => {
  it('is one page for a short table, with the block on it, and no break', () => {
    const p = plan(rowsOf(10), withBlock());
    expect(p.pages).toHaveLength(1);
    expect(p.pages[0]).toMatchObject({ from: 0, to: 10, block: true, headerLines: true, tableHeader: true });
    expect(p.breaks).toEqual([]);
    expect(p.sheet.gap).toBe(12);
    expect(p.sheet.blockStart).toBe(13);
  });
  it('puts rows on a page while they fit and starts the next page with the next row: no row is on two pages and none is lost', () => {
    const p = plan(rowsOf(300), withBlock());
    expect(p.pages.length).toBeGreaterThan(3);
    let next = 0;
    for (const page of p.pages) {
      expect(page.from).toBe(next);
      next = page.to;
    }
    expect(next).toBe(300);
    expect(p.breaks).toHaveLength(p.pages.length - 1);
    // A break is after the last row of its page, on the sheet.
    p.breaks.forEach((b, i) => expect(b).toBe(p.sheet.tableHeader + p.pages[i]!.to));
  });
  it('holds fewer rows on the first page (the lines and the header are there) and repeats the header row on the others, unless it is off', () => {
    const lines = [{ text: 'Title', align: 'center' as const, bold: true, size: 'large' as const }];
    const a = plan(rowsOf(300), { ...defaultPrintSettings(), header: lines });
    expect(a.pages[0]!.to - a.pages[0]!.from).toBeLessThan(a.pages[1]!.to - a.pages[1]!.from);
    expect(a.pages[1]!.tableHeader).toBe(true);
    expect(a.pages[1]!.headerLines).toBe(false);
    const off = plan(rowsOf(300), { ...defaultPrintSettings(), repeatHeader: false });
    expect(off.pages[1]!.tableHeader).toBe(false);
    // Without the repeated header a page holds one more row than with it.
    expect(off.pages[1]!.to - off.pages[1]!.from).toBeGreaterThan(a.pages[1]!.to - a.pages[1]!.from - 1);
  });
  it('puts the signature block on the last page when it fits there, and on a page of its own, after a break, when it does not', () => {
    let own = 0;
    let shared = 0;
    for (let n = 20; n < 200; n++) {
      const p = plan(rowsOf(n), withBlock());
      const last = p.pages.at(-1)!;
      expect(last.block).toBe(true);
      expect(p.pages.filter((x) => x.block)).toHaveLength(1);
      if (last.from === last.to) {
        own += 1;
        expect(p.breaks.at(-1)).toBe(p.sheet.lastTable);
        expect(p.sheet.gap).toBeNull();
        expect(p.sheet.blockStart).toBe(p.sheet.lastTable + 1);
        expect(last.tableHeader).toBe(true);
      } else {
        shared += 1;
        expect(p.sheet.gap).toBe(p.sheet.lastTable + 1);
      }
    }
    expect(own).toBeGreaterThan(0);
    expect(shared).toBeGreaterThan(own);
  });
  it('gives a row that is taller than a page a page of its own and loses nothing', () => {
    const rows: Cell[][] = [['a', 'x'], ['b', 'word '.repeat(2000)], ['c', 'x']];
    const p = plan(rows);
    expect(p.pages.map((x) => [x.from, x.to])).toEqual([[0, 1], [1, 2], [2, 3]]);
  });
  it('is one page with the header row for an empty table, and the block under it', () => {
    const p = plan([], withBlock());
    expect(p.pages).toHaveLength(1);
    expect(p.sheet.lastTable).toBe(1);
    expect(p.pages[0]).toMatchObject({ from: 0, to: 0, block: true });
  });
  it('is the same for the same input', () => {
    expect(plan(rowsOf(300), withBlock())).toEqual(plan(rowsOf(300), withBlock()));
  });
  it('holds more rows per page on A3, landscape fewer', () => {
    const a4 = plan(rowsOf(300));
    expect(plan(rowsOf(300), { ...defaultPrintSettings(), paper: 'A3' }).pages.length).toBeLessThan(a4.pages.length);
    expect(plan(rowsOf(300), { ...defaultPrintSettings(), orientation: 'landscape' }).pages.length).toBeGreaterThan(a4.pages.length);
  });
});

describe('the cells of a row for the preview', () => {
  it('are wrapped as the plan wraps them: the same lines that gave the height', () => {
    const p = plan([['a', 'a long note that has to wrap inside its cell, again and again and again, many more words than one line takes up']]);
    const cells = planRowCells(p, columns, [], ['a', 'a long note that has to wrap inside its cell, again and again and again, many more words than one line takes up']);
    expect(cells[1]!.lines.length * 15).toBe(p.rowHeights[0]);
    expect(cells.map((c) => c.align)).toEqual(['left', 'left']);
  });
});
