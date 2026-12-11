// SPEC 22.5 item 3 and G1 of Phase 15: for every generated layout the plan, the preview model and the cells of the xlsx file agree. The plan is turned into the
// model of the preview (`previewPages`); the same plan is written by the real writer; the file is read back with nothing but its own parts (merges, row heights,
// manual breaks, print titles, print area, footers, cells), and the pages and the objects that the FILE says must equal those of the preview. The file side
// never reads the plan.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Cell } from '../../../types';
import type { PrintSettings } from '../settings';
import { buildPrintWorkbook } from '../writer';
import type { PrintSheetInput } from '../writer';
import { planCanvas, previewPages } from './plan-canvas';
import type { CanvasPlan } from './plan-canvas';
import { resolvedTexts } from '../tokens';

import { base, columns, compareAgreement, generatedLayouts, numbers, readBack, rowsOf, sign, table, text, tokens } from './agreement-kit';

function input(rows: Cell[][], print: PrintSettings): PrintSheetInput {
  return { name: 'Report', table: { columns, rows }, numberLikeText: [], print, tokens: { ...tokens, rows: rows.length } };
}

async function check(rows: Cell[][], print: PrintSettings, language: 'vi' | 'en' = 'en'): Promise<{ plan: CanvasPlan; bytes: Uint8Array }> {
  const bytes = await buildPrintWorkbook([input(rows, print)], language);
  const plan = planCanvas({ columns, rows, numberLikeText: [], print: resolvedTexts(print, tokens), language });
  compareAgreement(expect, plan, await readBack(bytes, language), rows);
  return { plan, bytes };
}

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
    let most = 0;
    let warned = 0;
    for (const g of generatedLayouts(40)) {
      const { plan } = await check(rowsOf(g.rows, g.withWrap), g.print, g.language);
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
