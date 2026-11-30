// The real print check (SPEC 16.1 item 8): the file is converted to a PDF by LibreOffice, which prints a workbook with the manual breaks, the scale
// and the row heights that the file states. The pages of the PDF must be the pages of the plan, which is what the preview draws: the same number of
// pages, the same first and last row on each page, the signature block on the page that the plan puts it on, the footer "Page n/N", and no text cut off.
// LibreOffice and poppler are tools of the machine: where they are not installed this test is skipped (the unit tests of the plan and of the file still run).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Cell, Column } from '../../types';
import { planPrint } from './plan';
import type { PrintPlan } from './plan';
import { defaultPrintSettings } from './settings';
import type { PrintSettings } from './settings';
import { resolvedTexts } from './tokens';
import type { TokenContext } from './tokens';
import { buildPrintWorkbook } from './writer';

const have = (cmd: string): boolean => {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
const available = have('soffice') && have('pdftotext') && have('pdfinfo');

const tokens: TokenContext = { effectiveDate: '2026-09-30', runDate: '2026-10-05', flow: 'Check', rows: 0, params: {} };
const text = (name: string): Column => ({ name, type: 'text' });
const num = (name: string): Column => ({ name, type: 'number' });
const id = (i: number): string => `R${String(i + 1).padStart(5, '0')}`;
const END = 'ĐÍCH';
const NOTES = [
  'Ghi chú ngắn',
  `Ghi chú dài để xuống dòng trong ô khi in ra giấy, lặp đi lặp lại nhiều lần cho đủ dài ${END}`,
  `Một ghi chú rất dài, rất dài, rất dài, rất dài, rất dài, rất dài, rất dài, rất dài, rất dài, rất dài, rất dài, rất dài, rất dài, rất dài, rất dài ${END}`,
  `Nguyễn Thị Thanh Thuý đã làm thêm giờ vào ngày nghỉ theo lệnh của quản lý trực tiếp ${END}`,
];
const signers = [{ title: 'Prepared by', line: '(Ký, ghi rõ họ tên)', name: 'Nguyễn Văn An' }, { title: 'Approved by', line: '(Ký, ghi rõ họ tên)', name: '' }];
const header = [{ text: 'BÁO CÁO CHẤM CÔNG THÁNG {month_year}', align: 'center' as const, bold: true, size: 'large' as const }, { text: 'Flow: {flow}', align: 'left' as const, bold: false, size: 'normal' as const }];
const base = (): PrintSettings => ({ ...defaultPrintSettings(), header, dateLine: 'Hà Nội, ngày {day} tháng {month} năm {year}', signers });

interface Case {
  name: string;
  columns: Column[];
  rows: Cell[][];
  print: PrintSettings;
}

const notesRows = (n: number): Cell[][] => Array.from({ length: n }, (_, i) => [id(i), `Nhân viên ${i % 97}`, (i % 9) + 0.5, NOTES[i % NOTES.length]!]);
const idCols = [text('Id'), text('Name'), num('Hours'), text('Note')];

function ownPageCount(): number {
  for (let n = 30; n < 160; n++) {
    const plan = planOf({ name: 'own', columns: idCols, rows: notesRows(n), print: base() });
    const last = plan.pages.at(-1)!;
    if (last.block && last.from === last.to) return n;
  }
  throw new Error('no table size puts the block on a page of its own');
}

const planOf = (c: Case): PrintPlan => planPrint({ columns: c.columns, rows: c.rows, numberLikeText: [], print: resolvedTexts(c.print, { ...tokens, rows: c.rows.length }) });

const wide = Array.from({ length: 9 }, (_, i) => text(i === 0 ? 'Id' : `Column number ${i}`));
const wideRows = (n: number): Cell[][] => Array.from({ length: n }, (_, r) => wide.map((c, i) => (i === 0 ? id(r) : `${c.name} value ${r}`)));

const cases = (): Case[] => [
  { name: 'short', columns: idCols, rows: notesRows(10), print: base() },
  { name: 'long', columns: idCols, rows: notesRows(400), print: base() },
  { name: 'wrapped', columns: idCols, rows: notesRows(220), print: { ...base(), margins: 'wide' } },
  { name: 'many columns', columns: wide, rows: wideRows(150), print: base() },
  { name: 'a3 landscape narrow', columns: idCols, rows: notesRows(300), print: { ...base(), paper: 'A3', orientation: 'landscape', margins: 'narrow' } },
  { name: 'block on its own page', columns: idCols, rows: notesRows(ownPageCount()), print: base() },
  { name: 'no repeated header', columns: idCols, rows: notesRows(200), print: { ...base(), repeatHeader: false } },
  { name: 'letter', columns: idCols, rows: notesRows(200), print: { ...base(), paper: 'Letter' } },
  { name: 'big header lines', columns: idCols, rows: notesRows(80), print: { ...base(), header: [{ text: 'Một tiêu đề rất dài '.repeat(8), align: 'center', bold: true, size: 'xlarge' }, ...header] } },
  { name: 'not fit to width', columns: wide, rows: wideRows(60), print: { ...base(), fitWidth: false } },
];

/** The text without its spaces: poppler puts a space inside a letter with a mark, and a line break inside a wrapped word. */
const squeeze = (s: string): string => s.normalize('NFC').replace(/\s+/g, '');
const pdfText = (pdf: string, page: number): string => execFileSync('pdftotext', ['-f', String(page), '-l', String(page), '-layout', pdf, '-'], { encoding: 'utf8' });
const pdfPages = (pdf: string): number => Number(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [pdf], { encoding: 'utf8' }))![1]);

describe.skipIf(!available)('the file printed by LibreOffice has the pages of the plan', () => {
  it('has the same pages, the same rows on each page, the block, the footer and every word of the text, in every case', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'dfw-print-'));
    const all = cases();
    for (const [i, c] of all.entries()) {
      const bytes = await buildPrintWorkbook([{ name: 'Report', table: { columns: c.columns, rows: c.rows }, numberLikeText: [], print: c.print, tokens: { ...tokens, rows: c.rows.length } }], 'en');
      writeFileSync(path.join(dir, `case${i}.xlsx`), bytes);
    }
    execFileSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', dir, ...all.map((_, i) => path.join(dir, `case${i}.xlsx`))], { stdio: 'ignore', timeout: 240_000 });

    for (const [i, c] of all.entries()) {
      const pdf = path.join(dir, `case${i}.pdf`);
      expect(existsSync(pdf), `${c.name}: no PDF`).toBe(true);
      const plan = planOf(c);
      expect(pdfPages(pdf), `${c.name}: the number of pages`).toBe(plan.pages.length);
      const notes = c.rows.filter((r) => String(r[3] ?? '').includes(END)).length;
      let ends = 0;
      for (const page of plan.pages) {
        const t = pdfText(pdf, page.number);
        ends += squeeze(t).split(squeeze(END)).length - 1;
        expect(squeeze(t), `${c.name}: footer of page ${page.number}`).toContain(`Page${page.number}/${plan.pages.length}`);
        // A header line and the block are merged across all the columns, so with the columns on several pages across (fit to width off) their text is cut by the page: not checked then.
        if (!plan.widthOverflow) expect(squeeze(t).includes('Preparedby'), `${c.name}: block on page ${page.number}`).toBe(page.block);
        // The rows of the first column group are in the first column of the page: check them by their ids.
        if (page.columns.from === 0 && page.from < page.to) {
          expect(squeeze(t), `${c.name}: first row of page ${page.number}`).toContain(id(page.from));
          expect(squeeze(t), `${c.name}: last row of page ${page.number}`).toContain(id(page.to - 1));
          if (page.from > 0) expect(squeeze(t), `${c.name}: the row before page ${page.number}`).not.toContain(id(page.from - 1));
          if (page.to < c.rows.length) expect(squeeze(t), `${c.name}: the row after page ${page.number}`).not.toContain(id(page.to));
        }
        if (page.headerLines && !plan.widthOverflow) expect(squeeze(t), `${c.name}: header lines`).toContain(squeeze('BÁO CÁO CHẤM CÔNG THÁNG 09/2026'));
      }
      // No text is cut off by a row that is too low: every note shows its last word once (a table of a group of columns that does not hold the note is left out).
      if (plan.pages.every((p) => p.columns.from === 0 && p.columns.to === plan.columnWidths.length)) expect(ends, `${c.name}: words cut off`).toBe(notes);
    }
    expect(readFileSync(path.join(dir, 'case0.xlsx')).length).toBeGreaterThan(1000);
  }, 360_000);
});
