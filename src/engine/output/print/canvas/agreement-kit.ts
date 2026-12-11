// The pieces of the agreement test of Phase 15 (SPEC 22.5 item 3, G1) that the unit test and the browser acceptance test share: the generated layouts and the
// reader that takes pages and objects out of an xlsx file with nothing but its own parts. No test framework is imported; `expect` is passed in.
import * as XLSX from 'xlsx';
import type { Cell, Column } from '../../../types';
import { readEntryText, readZipDirectory } from '../../../xlsx-stream/zip';
import { printableArea } from '../pagination';
import { defaultPrintSettings } from '../settings';
import type { PrintSettings } from '../settings';
import type { CanvasPlan } from './plan-canvas';
import { previewPages } from './plan-canvas';
import type { CanvasObject } from './types';
import { PNG_B64 } from './image-fixtures';

export const lcg = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};
export const pickFrom = <T,>(rand: () => number, list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T;

export const columns: Column[] = [{ name: 'Id', type: 'text' }, { name: 'Name', type: 'text' }, { name: 'Hours', type: 'number' }, { name: 'Note', type: 'text' }];
export const NOTE = 'A note that is long enough to wrap in its column when the sheet is printed on paper, again and again';
export const rowsOf = (n: number, wrap: boolean): Cell[][] => Array.from({ length: n }, (_, i) => [`R${String(i + 1).padStart(5, '0')}`, `Name ${i % 17}`, (i % 9) + 0.5, wrap && i % 5 === 0 ? NOTE : 'ok']);
export const tokens = { effectiveDate: '2026-09-30', runDate: '2026-10-05', flow: 'Agreement', rows: 0, params: {} };

export const table = (row: number, over: Record<string, unknown> = {}): CanvasObject => ({ id: 'table', kind: 'table', mode: 'first', col: 1, row, repeatHeader: true, ...over }) as CanvasObject;
export const text = (id: string, over: Record<string, unknown> = {}): CanvasObject => ({ id, kind: 'text', mode: 'first', col: 1, cols: 3, row: 1, rows: 1, text: id, align: 'left', bold: false, size: 'normal', ...over }) as CanvasObject;
export const sign = (id: string, over: Record<string, unknown> = {}): CanvasObject => ({ id, kind: 'signatures', mode: 'follows', col: 1, cols: 4, row: 8, rows: 6, signers: [{ title: 'Maker', line: '(Ký)', name: '' }, { title: 'Boss', line: '(Ký)', name: '' }], ...over }) as CanvasObject;
export const image = (id: string, over: Record<string, unknown> = {}): CanvasObject => ({ id, kind: 'image', mode: 'first', col: 1, row: 1, offsetX: 3, offsetY: 4, width: 80, height: 30, keepShape: true, alt: '', type: 'image/png', data: PNG_B64, ...over }) as CanvasObject;
export const numbers = (id: string, mode: string, align: string): CanvasObject => ({ id, kind: 'pageNumbers', mode, align }) as CanvasObject;

export interface FilePage {
  items: string[];
  dataRows: string[];
  footer: string | null;
  points: number;
}

export const itemKey = (kind: string, c1: number, c2: number, localRow: number, rows: number, text: string): string => `${kind}|${c1}|${c2}|${localRow}|${rows}|${text}`;

export async function readBack(bytes: Uint8Array, language: 'vi' | 'en'): Promise<{ pages: FilePage[]; capacity: number }> {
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

export const base = (objects: CanvasObject[], over: Partial<PrintSettings> = {}): PrintSettings => ({ ...defaultPrintSettings(), ...over, canvas: { objects } });

export interface GeneratedLayout {
  rows: number;
  withWrap: boolean;
  language: 'en' | 'vi';
  print: PrintSettings;
}

/** The generated layouts: paper, orientation, margins, 1, 2 and 40 pages, every kind and mode, the table moved sideways. */
export function generatedLayouts(count: number, seed = 15): GeneratedLayout[] {
  const out: GeneratedLayout[] = [];
  const rand = lcg(seed);
  for (let n = 0; n < count; n++) {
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
      const withWrap = rand() < 0.5;
      const print = base(objects, { paper: pickFrom(rand, ['A4', 'A3', 'Letter'] as const), orientation: rand() < 0.5 ? 'portrait' : 'landscape', margins: pickFrom(rand, ['normal', 'narrow', 'wide'] as const) });
      out.push({ rows, withWrap, print, language: rand() < 0.5 ? 'en' : 'vi' });
  }
  return out;
}

type ExpectLike = (value: unknown, message?: string) => { toBe(x: unknown): void; toEqual(x: unknown): void; toBeLessThanOrEqual(x: number): void };

/** The pages and objects that the FILE says must equal those of the preview model of the plan. */
export function compareAgreement(expect: ExpectLike, plan: CanvasPlan, back: { pages: FilePage[]; capacity: number }, rows: Cell[][]): void {
  const model = previewPages(plan);
  expect(back.pages.length, 'pages').toBe(model.length);
  back.pages.forEach((p, k) => {
    const m = model[k]!;
    const expected = m.items.filter((i) => i.kind === 'image' || i.text !== '').map((i) => (i.kind === 'image' ? itemKey('image', i.c1, 0, i.localRow, i.image!.width, String(i.image!.height)) : itemKey('text', i.c1, i.c2, i.localRow, i.r2 - i.r1 + 1, i.text)));
    expect([...p.items].sort(), `page ${k + 1} objects`).toEqual([...expected].sort());
    expect(p.footer, `page ${k + 1} footer`).toBe(m.footer ? `${m.footer.align}:${m.footer.text}` : null);
    const planned = plan.pages[k]!;
    expect(p.dataRows, `page ${k + 1} table rows`).toEqual(rows.slice(planned.from, planned.to).map((r) => String(r[0])));
    if (!plan.warnings.some((w) => w.code === 'tooTall')) expect(p.points, `page ${k + 1} height`).toBeLessThanOrEqual(back.capacity + 0.001);
  });
}
