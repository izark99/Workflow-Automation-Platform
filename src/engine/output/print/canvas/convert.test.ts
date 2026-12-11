import { describe, expect, it } from 'vitest';
import type { Cell, Column } from '../../../types';
import { checkCanvas } from './check';
import { canvasFromPhase9 } from './convert';
import { planCanvas } from './plan-canvas';
import { planPrint } from '../plan';
import { defaultPrintSettings } from '../settings';
import type { PrintSettings } from '../settings';

const lcg = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
const pick = <T,>(rand: () => number, list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T;

const columnSets: Column[][] = [
  [{ name: 'Id', type: 'text' }, { name: 'Name', type: 'text' }, { name: 'Hours', type: 'number' }, { name: 'Day', type: 'date' }],
  [{ name: 'Id', type: 'text' }, { name: 'Note', type: 'text' }],
  Array.from({ length: 9 }, (_, i) => ({ name: `Column number ${i}`, type: 'text' as const })),
];
const NOTE = 'A long note that has to wrap inside its cell when the sheet is printed on paper, again and again and again';
const rowsFor = (columns: Column[], n: number): Cell[][] =>
  Array.from({ length: n }, (_, i) => columns.map((c, k) => (c.type === 'number' ? (i % 9) + 0.5 : c.type === 'date' ? `2026-09-${String((i % 28) + 1).padStart(2, '0')}` : k === 1 && i % 4 === 0 ? NOTE : `V${i}`)));

/** Every row of the sheet that the plan of Phase 9 holds, in points. */
function oldRowHeights(p: ReturnType<typeof planPrint>): number[] {
  const out: number[] = [];
  for (const l of p.headerLines) out.push(l.height);
  if (p.headerLines.length > 0) out.push(15);
  out.push(p.tableHeaderHeight, ...p.rowHeights);
  if (p.block) {
    if (p.sheet.gap !== null) out.push(15);
    for (const r of p.block.rows) out.push(r.height);
  }
  return out;
}

describe('a layout of Phase 9 as a canvas', () => {
  it('has the header lines as text boxes in order, the table under them, the block that follows the table, and the page numbers', () => {
    const print: PrintSettings = {
      ...defaultPrintSettings(),
      header: [{ text: 'Title', align: 'center', bold: true, size: 'large' }, { text: 'Second', align: 'left', bold: false, size: 'normal' }],
      dateLine: 'Ngày {day}',
      signers: [{ title: 'Maker', line: '(Ký)', name: 'An' }, { title: 'Boss', line: '(Ký)', name: '' }],
    };
    const canvas = canvasFromPhase9(print, 4);
    expect(canvas.objects.map((o) => [o.id, o.kind, o.mode])).toEqual([
      ['header-1', 'text', 'first'],
      ['header-2', 'text', 'first'],
      ['table', 'table', 'first'],
      ['date-line', 'text', 'follows'],
      ['signatures', 'signatures', 'follows'],
      ['page-numbers', 'pageNumbers', 'every'],
    ]);
    expect(canvas.objects[0]).toMatchObject({ row: 1, col: 1, cols: 4, align: 'center', bold: true, size: 'large', text: 'Title' });
    expect(canvas.objects[2]).toMatchObject({ row: 4, repeatHeader: true });
    expect(canvas.objects[3]).toMatchObject({ row: 6, align: 'right', cols: 4 });
    expect(canvas.objects[4]).toMatchObject({ row: 7, rows: 7, cols: 4 });
    // The converted canvas is a valid canvas, as the reader checks it.
    expect(checkCanvas(canvas).problems).toEqual([]);
  });
  it('a layout with no header lines has the table on the first row, and one without signers has no block; the page numbers can be off', () => {
    const print: PrintSettings = { ...defaultPrintSettings(), pageNumbers: false, repeatHeader: false };
    const canvas = canvasFromPhase9(print, 2);
    expect(canvas.objects.map((o) => o.kind)).toEqual(['table']);
    expect(canvas.objects[0]).toMatchObject({ row: 1, repeatHeader: false });
    expect(checkCanvas(canvas).problems).toEqual([]);
  });
  it('a block with no date line starts on the row under the gap, and with more signers than columns the block is as wide as the signers', () => {
    const print: PrintSettings = { ...defaultPrintSettings(), signers: Array.from({ length: 5 }, () => ({ title: 'T', line: 'L', name: '' })) };
    const canvas = canvasFromPhase9(print, 2);
    expect(canvas.objects.map((o) => o.id)).toEqual(['table', 'signatures', 'page-numbers']);
    expect(canvas.objects[1]).toMatchObject({ row: 3, cols: 5, rows: 6 });
    expect(checkCanvas(canvas).problems).toEqual([]);
  });
});

describe('the plan of the converted layout is the plan of the old one', () => {
  it('for generated layouts: the same scale, widths, row heights, pages, breaks and cells', () => {
    const rand = lcg(9);
    let ownPage = 0;
    let pages = 0;
    for (let n = 0; n < 120; n++) {
      const columns = pick(rand, columnSets);
      const rows = rowsFor(columns, pick(rand, [0, 1, 25, 60, 70, 200, 500]));
      const lines = Math.floor(rand() * 4);
      const signers = Math.floor(rand() * 6);
      const print: PrintSettings = {
        ...defaultPrintSettings(),
        paper: pick(rand, ['A4', 'A3', 'Letter'] as const),
        orientation: rand() < 0.5 ? 'portrait' : 'landscape',
        margins: pick(rand, ['normal', 'narrow', 'wide'] as const),
        fitWidth: true,
        repeatHeader: rand() < 0.7,
        pageNumbers: rand() < 0.6,
        header: Array.from({ length: lines }, (_, i) => ({ text: i === 0 && rand() < 0.4 ? 'A long title that has to wrap inside the columns of a narrow table when it is printed '.repeat(2) : `Line ${i}`, align: pick(rand, ['left', 'center', 'right'] as const), bold: rand() < 0.5, size: pick(rand, ['normal', 'large', 'xlarge'] as const) })),
        dateLine: signers > 0 && rand() < 0.6 ? 'Hà Nội, ngày 30 tháng 09 năm 2026' : '',
        signers: Array.from({ length: signers }, (_, i) => ({ title: i === 0 && rand() < 0.3 ? 'A long title of a signer that wraps in its narrow group of columns' : `Signer ${i}`, line: '(Ký, ghi rõ họ tên)', name: rand() < 0.4 ? 'Nguyễn Văn An' : '' })),
      };
      const old = planPrint({ columns, rows, numberLikeText: [], print });
      const next = planCanvas({ columns, rows, numberLikeText: [], print: { ...print, canvas: canvasFromPhase9(print, columns.length) }, language: 'vi' });
      const at = `layout ${n}`;
      expect(next.warnings, at).toEqual([]);
      expect(next.scale, at).toBe(old.scale);
      expect(next.columnWidths, at).toEqual(old.columnWidths);
      expect(next.capacity, at).toBeGreaterThan(0);
      expect(next.rowHeights, at).toEqual(oldRowHeights(old));
      expect(next.pages.map((p) => [p.from, p.to]), at).toEqual(old.pages.map((p) => [p.from, p.to]));
      expect(next.breaks, at).toEqual(old.breaks);
      expect(next.lastRow, at).toBe(old.sheet.lastRow);
      expect(next.tableHeaderRow, at).toBe(old.sheet.tableHeader);
      expect(next.titles, at).toEqual(print.repeatHeader ? { from: old.sheet.tableHeader, to: old.sheet.tableHeader } : null);
      expect(next.footer.every, at).toBe(print.pageNumbers ? 'center' : null);
      // The cells: the header lines across the table, the date line across the block, the signers in their groups.
      const cells = next.items.map((i) => `${i.r1}|${i.c1}|${i.c2}|${i.part}|${i.text}`).sort();
      const expected: string[] = old.headerLines.map((l, i) => `${i + 1}|1|${old.tableColumns}|text|${l.text}`);
      if (old.block && old.sheet.blockStart !== null) {
        let r = old.sheet.blockStart;
        for (const spec of old.block.rows) {
          if (spec.kind === 'date' && old.block.dateLine) expected.push(`${r}|1|${old.columnWidths.length}|text|${old.block.dateLine.text}`);
          for (const s of old.block.signers) {
            if (spec.kind === 'title') expected.push(`${r}|${s.from}|${s.to}|title|${s.title}`);
            if (spec.kind === 'line') expected.push(`${r}|${s.from}|${s.to}|line|${s.line}`);
            if (spec.kind === 'name') expected.push(`${r}|${s.from}|${s.to}|name|${s.name}`);
          }
          r += 1;
        }
      }
      expect(cells, at).toEqual(expected.sort());
      const own = old.pages.some((p) => p.block && p.from === p.to);
      if (own) ownPage += 1;
      pages = Math.max(pages, old.pages.length);
    }
    // The generator reached the cases that matter: a block on a page of its own, and many pages.
    expect(ownPage).toBeGreaterThan(0);
    expect(pages).toBeGreaterThan(8);
  });
});
