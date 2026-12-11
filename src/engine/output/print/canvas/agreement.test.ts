// SPEC 22.5 item 3 and G1 of Phase 15: for every generated layout the plan, the preview model and the cells of the xlsx file agree. The plan is turned into the
// model of the preview (`previewPages`); the same plan is written by the real writer; the file is read back with nothing but its own parts (merges, row heights,
// manual breaks, print titles, print area, footers, cells), and the pages and the objects that the FILE says must equal those of the preview. The file side
// never reads the plan.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import type { Cell, Column } from '../../../types';
import { readEntryText, readZipDirectory } from '../../../xlsx-stream/zip';
import { printableArea } from '../pagination';
import { defaultPrintSettings } from '../settings';
import type { PrintSettings } from '../settings';
import { buildPrintWorkbook } from '../writer';
import type { PrintSheetInput } from '../writer';
import { planCanvas, previewPages } from './plan-canvas';
import type { CanvasPlan } from './plan-canvas';
import type { CanvasObject } from './types';
import { resolvedTexts } from '../tokens';
import { PNG_B64 } from './image-fixtures';

const lcg = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
const pickFrom = <T,>(rand: () => number, list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T;

const columns: Column[] = [{ name: 'Id', type: 'text' }, { name: 'Name', type: 'text' }, { name: 'Hours', type: 'number' }, { name: 'Note', type: 'text' }];
const NOTE = 'A note that is long enough to wrap in its column when the sheet is printed on paper, again and again';
const rowsOf = (n: number, wrap: boolean): Cell[][] => Array.from({ length: n }, (_, i) => [`R${String(i + 1).padStart(5, '0')}`, `Name ${i % 17}`, (i % 9) + 0.5, wrap && i % 5 === 0 ? NOTE : 'ok']);
const tokens = { effectiveDate: '2026-09-30', runDate: '2026-10-05', flow: 'Agreement', rows: 0, params: {} };

const table = (row: number, over: Record<string, unknown> = {}): CanvasObject => ({ id: 'table', kind: 'table', mode: 'first', col: 1, row, repeatHeader: true, ...over }) as CanvasObject;
const text = (id: string, over: Record<string, unknown> = {}): CanvasObject => ({ id, kind: 'text', mode: 'first', col: 1, cols: 3, row: 1, rows: 1, text: id, align: 'left', bold: false, size: 'normal', ...over }) as CanvasObject;
const sign = (id: string, over: Record<string, unknown> = {}): CanvasObject => ({ id, kind: 'signatures', mode: 'follows', col: 1, cols: 4, row: 8, rows: 6, signers: [{ title: 'Maker', line: '(Ký)', name: '' }, { title: 'Boss', line: '(Ký)', name: '' }], ...over }) as CanvasObject;
const image = (id: string, over: Record<string, unknown> = {}): CanvasObject => ({ id, kind: 'image', mode: 'first', col: 1, row: 1, offsetX: 3, offsetY: 4, width: 80, height: 30, keepShape: true, alt: '', type: 'image/png', data: PNG_B64, ...over }) as CanvasObject;
const numbers = (id: string, mode: string, align: string): CanvasObject => ({ id, kind: 'pageNumbers', mode, align }) as CanvasObject;

interface FilePage {
  items: string[];
  dataRows: string[];
  footer: string | null;
  points: number;
}

const itemKey = (kind: string, c1: number, c2: number, localRow: number, rows: number, text: string): string => `${kind}|${c1}|${c2}|${localRow}|${rows}|${text}`;

async function readBack(bytes: Uint8Array, language: 'vi' | 'en'): Promise<{ pages: FilePage[]; capacity: number }> {
  const blob = new Blob([bytes as BlobPart]);
  const dir = await readZipDirectory(blob);
  const part = async (n: string): Promise<string> => readEntryText(blob, dir.get(n)!);
  const sheet = await part('xl/worksheets/sheet1.xml');
  const workbook = await part('xl/workbook.xml');
  const heights = new Map<number, number>();
  for (const m of sheet.matchAll(/<row r="(\d+)"[^>]*?\sht="([\d.]+)"/g)) heights.set(Number(m[1]), Number(m[2]));
  const lastRow = Number(/Print_Area[^>]*>[^<]*?\$?[A-Z]+\$?1:\$?[A-Z]+\$?(\d+)/.exec(workbook)![1]);
  const titles = /Print_Titles[^>]*>[^<]*?\$(\d+):\$(\d+)/.exec(workbook);
  const tFrom = titles ? Number(titles[1]) : 0;
  const tTo = titles ? Number(titles[2]) : -1;
  const breaks = [...sheet.matchAll(/<brk id="(\d+)"/g)].map((m) => Number(m[1]));
  const scale = Number(/<pageSetup[^>]*\sscale="(\d+)"/.exec(sheet)![1]);
  const paper = ({ 1: 'Letter', 8: 'A3', 9: 'A4' } as const)[Number(/paperSize="(\d+)"/.exec(sheet)![1]) as 1 | 8 | 9];
  const orientation = /orientation="landscape"/.test(sheet) ? 'landscape' : 'portrait';
  const side = Number(/<pageMargins left="([\d.]+)"/.exec(sheet)![1]);
  const margins = side === 0.7 ? 'normal' : side === 0.25 ? 'narrow' : 'wide';
  const capacity = Math.floor((printableArea({ paper, orientation, margins, fitWidth: true }).height * 100) / scale);
  const odd = /<oddFooter>&amp;([LCR])/.exec(sheet);
  const first = /<firstFooter>&amp;([LCR])/.exec(sheet);
  const letter = (m: RegExpExecArray | null): 'left' | 'center' | 'right' | null => (m ? ({ L: 'left', C: 'center', R: 'right' } as const)[m[1] as 'L'] : null);
  const word = language === 'vi' ? 'Trang' : 'Page';

  const ws = XLSX.read(bytes, { type: 'array' }).Sheets.Report!;
  const merges = new Map<string, XLSX.Range>();
  for (const m of ws['!merges'] ?? []) merges.set(XLSX.utils.encode_cell(m.s), m);
  const cells: { r: number; c: number; r2: number; c2: number; text: string }[] = [];
  const ids = new Map<number, string>();
  for (const addr of Object.keys(ws)) {
    if (addr.startsWith('!')) continue;
    const { r, c } = XLSX.utils.decode_cell(addr);
    const value = String((ws[addr] as XLSX.CellObject).v);
    if (/^R\d{5}$/.test(value)) {
      ids.set(r + 1, value);
      continue;
    }
    if (value === 'Id' || value === 'Name' || value === 'Hours' || value === 'Note' || value === 'ok' || /^Name \d+$/.test(value) || /^\d+(\.5)?$/.test(value) || value === NOTE) continue;
    const m = merges.get(addr);
    cells.push({ r: r + 1, c: c + 1, r2: (m ? m.e.r : r) + 1, c2: (m ? m.e.c : c) + 1, text: value });
  }
  const anchors: { c: number; r: number; cx: number; cy: number }[] = [];
  const drawingName = [...dir.keys()].find((n) => /xl\/drawings\/drawing\d+\.xml$/.test(n));
  if (drawingName) {
    for (const m of (await part(drawingName)).matchAll(/<xdr:from><xdr:col>(\d+)<\/xdr:col>.*?<xdr:row>(\d+)<\/xdr:row>.*?<\/xdr:from><xdr:ext cx="(\d+)" cy="(\d+)"/gs)) anchors.push({ c: Number(m[1]) + 1, r: Number(m[2]) + 1, cx: Number(m[3]), cy: Number(m[4]) });
  }
  const bounds = [0, ...breaks, lastRow];
  const titleRows = tTo - tFrom + 1;
  const pages: FilePage[] = [];
  for (let k = 0; k + 1 < bounds.length; k++) {
    const firstRow = bounds[k]! + 1;
    const lastOfPage = bounds[k + 1]!;
    const local = (r: number): number | null => {
      if (r >= firstRow && r <= lastOfPage) return k === 0 ? r : titleRows + (r - firstRow) + 1;
      if (k > 0 && r >= tFrom && r <= tTo) return r - tFrom + 1;
      return null;
    };
    const items: string[] = [];
    for (const c of cells) {
      const l = local(c.r);
      if (l !== null) items.push(itemKey('text', c.c, c.c2, l, c.r2 - c.r + 1, c.text));
    }
    for (const a of anchors) {
      const l = local(a.r);
      if (l !== null) items.push(itemKey('image', a.c, 0, l, a.cx / 9525, String(a.cy / 9525)));
    }
    const dataRows: string[] = [];
    let points = 0;
    for (let r = firstRow; r <= lastOfPage; r++) {
      points += heights.get(r) ?? 15;
      if (ids.has(r)) dataRows.push(ids.get(r)!);
    }
    for (let r = tFrom; k > 0 && r <= tTo; r++) points += heights.get(r) ?? 15;
    const align = k === 0 && first ? letter(first) : letter(odd);
    pages.push({ items, dataRows, points, footer: align ? `${align}:${word} ${k + 1}/${bounds.length - 1}` : null });
  }
  return { pages, capacity };
}

function input(rows: Cell[][], print: PrintSettings): PrintSheetInput {
  return { name: 'Report', table: { columns, rows }, numberLikeText: [], print, tokens: { ...tokens, rows: rows.length } };
}

async function check(rows: Cell[][], print: PrintSettings, language: 'vi' | 'en' = 'en'): Promise<{ plan: CanvasPlan; bytes: Uint8Array }> {
  const bytes = await buildPrintWorkbook([input(rows, print)], language);
  const plan = planCanvas({ columns, rows, numberLikeText: [], print: resolvedTexts(print, tokens), language });
  const back = await readBack(bytes, language);
  const model = previewPages(plan);
  expect(back.pages.length, 'pages').toBe(model.length);
  back.pages.forEach((p, k) => {
    const m = model[k]!;
    const expected = m.items.filter((i) => i.kind === 'image' || i.text !== '').map((i) => (i.kind === 'image' ? itemKey('image', i.c1, 0, i.localRow, i.image!.width, String(i.image!.height)) : itemKey('text', i.c1, i.c2, i.localRow, i.r2 - i.r1 + 1, i.text)));
    expect(p.items.sort(), `page ${k + 1} objects`).toEqual(expected.sort());
    expect(p.footer, `page ${k + 1} footer`).toBe(m.footer ? `${m.footer.align}:${m.footer.text}` : null);
    const planned = plan.pages[k]!;
    expect(p.dataRows, `page ${k + 1} table rows`).toEqual(rows.slice(planned.from, planned.to).map((r) => String(r[0])));
    if (!plan.warnings.some((w) => w.code === 'tooTall')) expect(p.points, `page ${k + 1} height`).toBeLessThanOrEqual(back.capacity + 0.001);
  });
  return { plan, bytes };
}

const base = (objects: CanvasObject[], over: Partial<PrintSettings> = {}): PrintSettings => ({ ...defaultPrintSettings(), ...over, canvas: { objects } });

describe('the real writer and the preview agree', () => {
  it('a hand-made layout: a title, a band on every page, signatures that follow the table, a foot, page numbers', async () => {
    const objects = [
      text('title', { cols: 4, bold: true, size: 'large', align: 'center' }),
      text('band', { row: 3, cols: 4, mode: 'every' }),
      table(4),
      text('foot', { row: 7, cols: 4, mode: 'every', text: 'Foot of every page' }),
      sign('sign', { row: 9, signers: [{ title: 'Maker', line: '(Ký)', name: 'An' }, { title: 'Boss', line: '(Ký)', name: '' }], rows: 7 }),
      numbers('n', 'every', 'right'),
    ];
    const { plan } = await check(rowsOf(180, true), base(objects));
    expect(plan.pages.length).toBeGreaterThan(2);
  });
  it('an empty table, one row, a table that ends on page 1, and an object that follows with a mode last and first', async () => {
    for (const n of [0, 1, 9]) await check(rowsOf(n, false), base([text('a', { row: 1 }), table(3), text('b', { row: 6, mode: 'last' }), text('c', { row: 8, mode: 'follows' }), text('d', { row: 10, mode: 'first' }), numbers('n', 'first', 'left')]));
  });
  it('the same in Vietnamese: the footer says Trang', async () => {
    await check(rowsOf(120, false), base([table(2), numbers('n', 'every', 'center')]), 'vi');
  });

  it('generated layouts: paper, orientation, margins, 1, 2 and 40 pages, every kind and mode, the table moved sideways', async () => {
    const rand = lcg(15);
    let most = 0;
    let warned = 0;
    for (let n = 0; n < 40; n++) {
      const T = 3 + Math.floor(rand() * 5);
      const objects: CanvasObject[] = [table(T, { repeatHeader: rand() < 0.7, col: rand() < 0.3 ? 3 : 1 })];
      const count = Math.floor(rand() * 6);
      for (let i = 0; i < count; i++) {
        const above = rand() < 0.45;
        const row = above ? 1 + Math.floor(rand() * (T - 1)) : T + 1 + Math.floor(rand() * 6);
        const mode = pickFrom(rand, ['first', 'every', 'last', 'follows'] as const);
        objects.push(rand() < 0.65 ? text(`o${i}`, { row, mode, col: 1 + Math.floor(rand() * 3), cols: 1 + Math.floor(rand() * 4), text: `Text ${i} ${'word '.repeat(Math.floor(rand() * 8))}`.trim(), bold: rand() < 0.3, size: pickFrom(rand, ['normal', 'large', 'xlarge'] as const), align: pickFrom(rand, ['left', 'center', 'right'] as const) }) : sign(`o${i}`, { row, mode, signers: [{ title: `Signer ${i}`, line: '(Ký)', name: rand() < 0.3 ? 'N' : '' }], rows: 7 }));
      }
      for (let k = 0; k < Math.floor(rand() * 4); k++) {
        const above = rand() < 0.5;
        objects.push(image(`img${k}`, { col: 1 + Math.floor(rand() * 3), row: above ? 1 + Math.floor(rand() * (T - 1)) : T + 1 + Math.floor(rand() * 6), mode: pickFrom(rand, ['first', 'every', 'last', 'follows'] as const), width: 30 + Math.floor(rand() * 90), height: 20 + Math.floor(rand() * 60) }));
      }
      if (rand() < 0.5) objects.push(numbers('n', pickFrom(rand, ['every', 'first', 'last'] as const), pickFrom(rand, ['left', 'center', 'right'] as const)));
      const rows = pickFrom(rand, [0, 1, 20, 150, 1700] as const);
      const { plan } = await check(rowsOf(rows, rand() < 0.5), base(objects, { paper: pickFrom(rand, ['A4', 'A3', 'Letter'] as const), orientation: rand() < 0.5 ? 'portrait' : 'landscape', margins: pickFrom(rand, ['normal', 'narrow', 'wide'] as const) }), rand() < 0.5 ? 'en' : 'vi');
      most = Math.max(most, plan.pages.length);
      if (plan.warnings.length > 0) warned += 1;
    }
    expect(most).toBeGreaterThanOrEqual(30);
    expect(warned).toBeGreaterThan(0);
  }, 300_000);
});

const have = (cmd: string): boolean => {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
const printer = have('soffice') && have('pdftotext') && have('pdfinfo');

describe.skipIf(!printer)('LibreOffice prints the pages of the plan of a canvas', () => {
  it('has the pages, the text of each object on its page, the first and last row of the table of each page, and the footer', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dfw-canvas-'));
    const layouts: { rows: Cell[][]; print: PrintSettings }[] = [
      { rows: rowsOf(130, true), print: base([text('Title', { cols: 4, row: 1 }), text('Band', { row: 2, mode: 'every', cols: 4 }), table(3), text('Foot', { row: 6, mode: 'every', cols: 4 }), sign('Sign', { row: 8 }), numbers('n', 'every', 'center')]) },
      { rows: rowsOf(300, false), print: base([table(2), text('Last', { row: 4, mode: 'last', cols: 4 }), numbers('n', 'last', 'right')], { paper: 'A3', orientation: 'landscape' }) },
      { rows: rowsOf(9, false), print: base([text('Only', { row: 1 }), table(3), text('Follow', { row: 5, mode: 'follows' })], { paper: 'Letter' }) },
    ];
    for (const [i, l] of layouts.entries()) writeFileSync(path.join(dir, `c${i}.xlsx`), await buildPrintWorkbook([input(l.rows, l.print)], 'en'));
    execFileSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', dir, ...layouts.map((_, i) => path.join(dir, `c${i}.xlsx`))], { stdio: 'ignore', timeout: 240_000 });
    const squeeze = (t: string): string => t.replace(/\s+/g, '');
    for (const [i, l] of layouts.entries()) {
      const pdf = path.join(dir, `c${i}.pdf`);
      const plan = planCanvas({ columns, rows: l.rows, numberLikeText: [], print: resolvedTexts(l.print, tokens), language: 'en' });
      expect(Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [pdf], { encoding: 'utf8' }))![1]), `layout ${i}: pages`).toBe(plan.pages.length);
      previewPages(plan).forEach((m, k) => {
        const t = squeeze(execFileSync('pdftotext', ['-f', String(k + 1), '-l', String(k + 1), '-layout', pdf, '-'], { encoding: 'utf8' }));
        for (const it of m.items) if (it.kind === 'text' && it.text !== '') expect(t, `layout ${i} page ${k + 1}: ${it.text}`).toContain(squeeze(it.text));
        const p = plan.pages[k]!;
        if (p.to > p.from) {
          expect(t, `layout ${i} page ${k + 1}: first row`).toContain(String(l.rows[p.from]![0]));
          expect(t, `layout ${i} page ${k + 1}: last row`).toContain(String(l.rows[p.to - 1]![0]));
        }
        if (m.footer) expect(t, `layout ${i} page ${k + 1}: footer`).toContain(squeeze(m.footer.text));
      });
    }
  }, 360_000);
});
