// T15.1b: the agreement test of the spike. The plan is turned into the model of the preview; the same plan is written to an xlsx; the file is then read
// back with nothing but its own parts (merges, row heights, breaks, print titles, print area, footer, drawing anchors, cells), and the pages and the
// objects that the FILE says must equal the ones of the preview model. The file side never reads the plan.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import { planSpike, previewModel, writeSpike } from './canvas-spike';
import type { PreviewItem, SLayout, SObj, STable } from './canvas-spike';
import { printableArea } from './pagination';
import { readEntryText, readZipDirectory } from '../../xlsx-stream/zip';

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const pickFrom = <T,>(rand: () => number, list: readonly T[]): T => list[Math.floor(rand() * list.length)] as T;

interface FilePage {
  number: number;
  items: PreviewItem[];
  dataRows: number;
  footer: string | null;
  points: number;
}

async function readBack(bytes: Uint8Array): Promise<{ pages: FilePage[]; warnings: string[] }> {
  const blob = new Blob([bytes as BlobPart]);
  const dir = await readZipDirectory(blob);
  const part = async (n: string): Promise<string> => readEntryText(blob, dir.get(n)!);
  const sheet = await part('xl/worksheets/sheet1.xml');
  const workbook = await part('xl/workbook.xml');
  const warnings: string[] = [];
  const heights = new Map<number, number>();
  for (const m of sheet.matchAll(/<row r="(\d+)"[^>]*?\sht="([\d.]+)"/g)) heights.set(Number(m[1]), Number(m[2]));
  const area = /Print_Area[^>]*>[^<]*?\$?[A-Z]+\$?1:\$?[A-Z]+\$?(\d+)/.exec(workbook);
  const lastRow = Number(area![1]);
  const titles = /Print_Titles[^>]*>[^<]*?\$(\d+):\$(\d+)/.exec(workbook);
  const tFrom = titles ? Number(titles[1]) : 0;
  const tTo = titles ? Number(titles[2]) : -1;
  const breaks = [...sheet.matchAll(/<brk id="(\d+)"/g)].map((m) => Number(m[1]));
  const scale = Number(/<pageSetup[^>]*\sscale="(\d+)"/.exec(sheet)![1]);
  const paper = { 1: 'Letter', 8: 'A3', 9: 'A4' }[Number(/paperSize="(\d+)"/.exec(sheet)![1])] as 'A4' | 'A3' | 'Letter';
  const orientation = /orientation="landscape"/.test(sheet) ? 'landscape' : 'portrait';
  const side = Number(/<pageMargins left="([\d.]+)"/.exec(sheet)![1]);
  const margins = side === 0.7 ? 'normal' : side === 0.25 ? 'narrow' : 'wide';
  const area2 = printableArea({ paper, orientation, margins, fitWidth: true });
  const capacity = Math.floor((area2.height * 100) / scale);
  const footer = /<oddFooter>&amp;([LCR])Page/.exec(sheet);
  const align = footer ? { L: 'left', C: 'center', R: 'right' }[footer[1] as 'L'] : null;

  const wb = XLSX.read(bytes, { type: 'array' });
  const ws = wb.Sheets.Report!;
  const merges = new Map<string, XLSX.Range>();
  for (const m of ws['!merges'] ?? []) merges.set(XLSX.utils.encode_cell(m.s), m);
  const cells: { r: number; c: number; r2: number; c2: number; text: string }[] = [];
  const tableCells = new Map<number, number>();
  for (const addr of Object.keys(ws)) {
    if (addr.startsWith('!')) continue;
    const { r, c } = XLSX.utils.decode_cell(addr);
    const text = String((ws[addr] as XLSX.CellObject).v);
    if (text.startsWith('tbl:')) {
      if (text.startsWith('tbl:h') || Number(text.split(':')[2]) === 0) tableCells.set(r + 1, (tableCells.get(r + 1) ?? 0) + 1);
      continue;
    }
    const m = merges.get(addr);
    cells.push({ r: r + 1, c: c + 1, r2: (m ? m.e.r : r) + 1, c2: (m ? m.e.c : c) + 1, text });
  }
  // The images: one anchor each, in the drawing of the sheet.
  const anchors: { r: number; c: number; rows: number; cols: number }[] = [];
  const drawingName = [...dir.keys()].find((n) => /xl\/drawings\/drawing\d+\.xml$/.test(n));
  if (drawingName) {
    const d = await part(drawingName);
    for (const m of d.matchAll(/<xdr:from><xdr:col>(\d+)<\/xdr:col>.*?<xdr:row>(\d+)<\/xdr:row>.*?<\/xdr:from><xdr:ext cx="(\d+)" cy="(\d+)"/gs))
      anchors.push({ c: Number(m[1]) + 1, r: Number(m[2]) + 1, cols: Math.round(Number(m[3]) / 9525 / 89), rows: Math.round(Number(m[4]) / 9525 / 20) });
  }

  // The pages of the file: the rows between its manual breaks; the print titles come first on every page after the first.
  const bounds = [0, ...breaks, lastRow];
  const titleRows = tTo - tFrom + 1;
  const pages: FilePage[] = [];
  for (let k = 0; k + 1 < bounds.length; k++) {
    const first = bounds[k]! + 1;
    const last = bounds[k + 1]!;
    const local = (r: number): number | null => {
      if (r >= first && r <= last) return k === 0 ? r : titleRows + (r - first) + 1;
      if (k > 0 && r >= tFrom && r <= tTo) return r - tFrom + 1;
      return null;
    };
    const items: PreviewItem[] = [];
    for (const c of cells) {
      const l = local(c.r);
      if (l !== null) items.push({ id: '', kind: 'text', c1: c.c, c2: c.c2, localRow: l, rows: c.r2 - c.r + 1, text: c.text });
    }
    for (const a of anchors) {
      const l = local(a.r);
      if (l !== null) items.push({ id: '', kind: 'image', c1: a.c, c2: a.c + a.cols - 1, localRow: l, rows: a.rows, text: 'image' });
    }
    let dataRows = 0;
    let points = 0;
    for (let r = first; r <= last; r++) {
      points += heights.get(r) ?? 15;
      dataRows += tableCells.has(r) ? 1 : 0;
    }
    for (let r = tFrom; k > 0 && r <= tTo; r++) points += heights.get(r) ?? 15;
    pages.push({ number: k + 1, items, dataRows, points, footer: align ? `${align}:Page ${k + 1}/${bounds.length - 1}` : null });
  }
  if (pages.some((p) => p.points > capacity)) warnings.push('a page of the file is taller than the paper');
  return { pages, warnings };
}

const key = (i: PreviewItem): string => `${i.kind}|${i.c1}|${i.c2}|${i.localRow}|${i.rows}|${i.text}`;
const sorted = (items: PreviewItem[]): string[] => items.map(key).sort();

function checkAgreement(layout: SLayout, table: STable, bytes: Uint8Array, back: Awaited<ReturnType<typeof readBack>>): void {
  const plan = planSpike(layout, table);
  const model = previewModel(plan);
  expect(back.pages.length, 'pages').toBe(model.length);
  expect(back.warnings).toEqual([]);
  back.pages.forEach((p, k) => {
    const m = model[k]!;
    expect(sorted(p.items), `page ${k + 1} objects`).toEqual(sorted(m.items));
    expect(p.footer, `page ${k + 1} footer`).toBe(m.footer);
    const planned = plan.pages[k]!;
    // The rows of the table on the page: the header row on page 1, and the data rows that the plan put there.
    expect(p.dataRows - (k === 0 ? 1 : 0), `page ${k + 1} table rows`).toBe(planned.dataTo - planned.dataFrom + 1);
  });
  expect(bytes.byteLength).toBeGreaterThan(0);
}

const baseLayout = (over: Partial<SLayout> = {}): SLayout => ({ paper: 'A4', orientation: 'portrait', margins: 'normal', tableCol: 1, tableRow: 4, tableCols: 4, repeatHeader: true, objects: [], ...over });
const text = (id: string, over: Partial<SObj>): SObj => ({ id, kind: 'text', col: 1, cols: 3, row: 1, rows: 1, mode: 'first', text: id, ...over });

const have = (cmd: string): boolean => {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
const printer = have('soffice') && have('pdftotext') && have('pdfinfo');
/** Layouts that the generated test made, for the print check by LibreOffice. */
const printed: { layout: SLayout; table: STable; bytes: Uint8Array }[] = [];

describe('the spike: the plan, the preview model and the cells of the file agree', () => {
  it('a hand-made layout: a title on the first page, a band on every page, a signature that follows the table, an image in the foot, page numbers', async () => {
    const layout = baseLayout({
      objects: [
        text('title', { row: 1, cols: 4, mode: 'first' }),
        text('band', { row: 3, cols: 4, mode: 'every' }),
        { id: 'sign', kind: 'signatures', col: 1, cols: 4, row: 6, rows: 6, mode: 'follows', signers: 2 },
        { id: 'logo', kind: 'image', col: 1, cols: 1, row: 9, rows: 2, mode: 'every' },
        { id: 'num', kind: 'pageNumbers', col: 1, cols: 1, row: 1, rows: 1, mode: 'every', align: 'right' },
      ],
    });
    const table: STable = { rows: 130 };
    const plan = planSpike(layout, table);
    expect(plan.warnings).toEqual([]);
    expect(plan.pages.length).toBeGreaterThan(2);
    const bytes = await writeSpike(layout, plan);
    checkAgreement(layout, table, bytes, await readBack(bytes));
  });

  it('an empty table, and a table that ends on page 1, with every mode', async () => {
    for (const rows of [0, 1, 9]) {
      const layout = baseLayout({
        objects: [text('a', { row: 1, mode: 'first' }), text('b', { row: 6, mode: 'last' }), text('c', { row: 8, mode: 'follows' }), text('d', { row: 10, mode: 'every' })],
      });
      const bytes = await writeSpike(layout, planSpike(layout, { rows }));
      checkAgreement(layout, { rows }, bytes, await readBack(bytes));
    }
  });

  it('generated layouts: paper, orientation, margins, 1, 2 and 40 pages, all kinds and modes, the table moved sideways', async () => {
    const rand = lcg(15);
    const papers = ['A4', 'A3', 'Letter'] as const;
    const kinds = ['text', 'signatures', 'image'] as const;
    const modes = ['first', 'every', 'last', 'follows'] as const;
    let seen40 = false;
    let withWarnings = 0;
    for (let n = 0; n < 48; n++) {
      const tableRow = 3 + Math.floor(rand() * 6);
      const objects: SObj[] = [];
      const count = Math.floor(rand() * 7);
      for (let i = 0; i < count; i++) {
        const above = rand() < 0.45;
        const kind = pickFrom(rand, kinds);
        const rows = kind === 'signatures' ? 6 : kind === 'image' ? 1 + Math.floor(rand() * 3) : 1 + Math.floor(rand() * 2);
        objects.push({
          id: `o${i}`,
          kind,
          col: 1 + Math.floor(rand() * 3),
          cols: 1 + Math.floor(rand() * 4),
          row: above ? 1 + Math.floor(rand() * (tableRow - 1)) : tableRow + 1 + Math.floor(rand() * 6),
          rows,
          mode: pickFrom(rand, modes),
          signers: 1 + Math.floor(rand() * 3),
          text: `T${i}`,
        });
      }
      if (rand() < 0.5) objects.push({ id: 'num', kind: 'pageNumbers', col: 1, cols: 1, row: 1, rows: 1, mode: 'every', align: pickFrom(rand, ['left', 'center', 'right'] as const) });
      const layout = baseLayout({
        paper: pickFrom(rand, papers),
        orientation: rand() < 0.5 ? 'portrait' : 'landscape',
        margins: pickFrom(rand, ['normal', 'narrow', 'wide'] as const),
        tableRow,
        tableCol: rand() < 0.3 ? 3 : 1,
        tableCols: 2 + Math.floor(rand() * 4),
        repeatHeader: rand() < 0.7,
        objects,
      });
      const perPage = Math.floor(planSpike(layout, { rows: 0 }).capacity / 15);
      const pagesWanted = pickFrom(rand, [1, 2, 3, 40] as const);
      const rows = pagesWanted === 1 ? Math.floor(perPage / 3) : Math.floor((pagesWanted - 1) * perPage * 0.85) + 5;
      const heights = rand() < 0.4 ? Array.from({ length: rows }, () => (rand() < 0.2 ? 30 : 15)) : undefined;
      const table: STable = { rows, ...(heights ? { heights } : {}) };
      const plan = planSpike(layout, table);
      if (plan.warnings.length > 0) withWarnings += 1;
      if (plan.pages.length >= 35) seen40 = true;
      const bytes = await writeSpike(layout, plan);
      checkAgreement(layout, table, bytes, await readBack(bytes));
      if (printed.length < 14) printed.push({ layout, table, bytes });
    }
    expect(seen40).toBe(true);
    expect(withWarnings).toBeGreaterThan(0);
  }, 240_000);
});

// The same check on paper: LibreOffice prints the files, and the pages of the PDF are the pages of the plan, with the objects of the preview model on them.
describe.skipIf(!printer)('the spike: LibreOffice prints the pages of the plan', () => {
  it('has the same number of pages, the text of every object on its pages, and the first and last row of the table of each page', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dfw-spike-'));
    printed.forEach((c, i) => writeFileSync(path.join(dir, `c${i}.xlsx`), c.bytes));
    execFileSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', dir, ...printed.map((_, i) => path.join(dir, `c${i}.xlsx`))], { stdio: 'ignore', timeout: 240_000 });
    const squeeze = (t: string): string => t.replace(/\s+/g, '');
    expect(printed.length).toBeGreaterThan(5);
    printed.forEach((c, i) => {
      const pdf = path.join(dir, `c${i}.pdf`);
      const plan = planSpike(c.layout, c.table);
      const pages = Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [pdf], { encoding: 'utf8' }))![1]);
      expect(pages, `layout ${i}: pages`).toBe(plan.pages.length);
      const model = previewModel(plan);
      model.forEach((m, k) => {
        const t = squeeze(execFileSync('pdftotext', ['-f', String(k + 1), '-l', String(k + 1), '-layout', pdf, '-'], { encoding: 'utf8' }));
        for (const it of m.items) if (it.kind === 'text') expect(t, `layout ${i} page ${k + 1}: ${it.text}`).toContain(squeeze(it.text));
        const p = plan.pages[k]!;
        if (p.dataTo >= p.dataFrom) {
          expect(t, `layout ${i} page ${k + 1}: first row`).toContain(`tbl:${p.dataFrom}:0`);
          expect(t, `layout ${i} page ${k + 1}: last row`).toContain(`tbl:${p.dataTo}:0`);
        }
        if (m.footer) expect(t, `layout ${i} page ${k + 1}: footer`).toContain(`Page${k + 1}/${pages}`);
      });
    });
  }, 360_000);
});
