import { expect, test } from '@playwright/test';
import { xlsxBytes } from '../scripts/lib/refimport-fixtures';
import type { FixtureCell } from '../scripts/lib/refimport-fixtures';
import { csvOf, expectWorkbook, runGenerated } from './new-steps-kit';

// G1 of Phase 12 (SPEC 19.5): Input file, List columns, Output, run through the real engine in Chromium. The expected rows are computed here with a
// plain loop from the names that the test wrote into the file; nothing is read from `testcase/`.

/** What the step promises: one row for each column, in the order of the file, with Position from 1. */
const expectedList = (names: string[]): FixtureCell[][] => names.map((n, i) => [i + 1, n]);
const COLUMNS = ['Position', 'Column name'];

/** Names with Vietnamese marks, quotes, a comma, brackets, and a name of only spaces (which the engine keeps as it is). */
const HARD = ['Mã nhân viên', 'Họ và tên', 'Số giờ làm thêm', 'He said "hi"', "O'Brien", 'a,b', '[OT hours]', '   ', 'Ngày'];

/**
 * The names that the Input step gives (SPEC 13.2): a header cell that is empty, or holds only spaces, has no name, so the column is called
 * `Column N` with N its place in the table; every other name is kept exactly as it is written.
 */
const named = (header: string[]): string[] => header.map((h, i) => (h.trim() === '' ? `Column ${i + 1}` : h));

const row = (names: string[], i: number): FixtureCell[] => names.map((_, c) => `v${i}-${c}`);

/** A sheet with a title block above the header: the header is on row 4 and the table starts in column B. */
function regionSheet(names: string[]): FixtureCell[][] {
  const width = names.length + 1;
  const blank = (): FixtureCell[] => Array<FixtureCell>(width).fill(null);
  const title = blank();
  title[1] = 'Báo cáo tháng 9';
  const note = blank();
  note[1] = 'Prepared by HR';
  return [title, note, blank(), [null, ...names], [null, ...row(names, 1)], [null, ...row(names, 2)]];
}

test.describe('List columns', () => {
  test('an xlsx file with a title block above, the header on row 4, a row number column, Vietnamese and hard names', async ({ page }) => {
    const bytes = xlsxBytes([{ name: 'Data', rows: regionSheet(HARD) }]);
    const reply = await runGenerated(page, {
      inputs: ['File'],
      files: { File: { name: 'report.xlsx', bytes } },
      inputSettings: { File: { sheet: 'Data', headerRow: 4, firstColumn: 2, rowNumberColumn: 'file_row' } },
      nodes: [{ id: 'list', type: 'column_list', settings: {} }],
      edges: [{ source: 'in_File', target: 'list' }],
      outputs: [{ sheet: 'Columns', from: 'list' }],
    });
    expectWorkbook(reply, [{ name: 'Columns', columns: COLUMNS, rows: expectedList([...named(HARD), 'file_row']) }]);
  });

  test('a csv file with two lines above the header and names with quotes and commas', async ({ page }) => {
    const names = ['Mã nhân viên', 'Họ và tên', 'He said "hi"', 'a,b', '   ', 'Số giờ'];
    const text = `Báo cáo\nPrepared by HR\n${csvOf(names, [row(names, 1), row(names, 2)])}`;
    const reply = await runGenerated(page, {
      inputs: ['File'],
      files: { File: { name: 'report.csv', text } },
      inputSettings: { File: { headerRow: 3 } },
      nodes: [{ id: 'list', type: 'column_list', settings: {} }],
      edges: [{ source: 'in_File', target: 'list' }],
      outputs: [{ sheet: 'Columns', from: 'list' }],
    });
    // A csv header of only spaces is kept as it is written, while an xlsx header of only spaces becomes `Column N`: the two readers differ today.
    // Phase 12 does not change how names are read, so each test states what its reader does (see the log of T12.4).
    expectWorkbook(reply, [{ name: 'Columns', columns: COLUMNS, rows: expectedList(names) }]);
  });

  test('a file with 100 columns', async ({ page }) => {
    const names = Array.from({ length: 100 }, (_, i) => `Cột ${i + 1}`);
    const reply = await runGenerated(page, {
      inputs: ['File'],
      files: { File: { name: 'wide.xlsx', bytes: xlsxBytes([{ name: 'Data', rows: [names, row(names, 1)] }]) } },
      nodes: [{ id: 'list', type: 'column_list', settings: {} }],
      edges: [{ source: 'in_File', target: 'list' }],
      outputs: [{ sheet: 'Columns', from: 'list' }],
    });
    expectWorkbook(reply, [{ name: 'Columns', columns: COLUMNS, rows: expectedList(names) }]);
  });

  test('the same flow on a file with other columns gives the other list', async ({ page }) => {
    const run = async (names: string[]) =>
      runGenerated(page, {
        inputs: ['File'],
        files: { File: { name: 'any.csv', text: csvOf(names, [row(names, 1)]) } },
        nodes: [{ id: 'list', type: 'column_list', settings: {} }],
        edges: [{ source: 'in_File', target: 'list' }],
        outputs: [{ sheet: 'Columns', from: 'list' }],
      });
    const first = ['Id', 'Name', 'Hours'];
    const second = ['Id', 'Name', 'Hours', 'Overtime', 'Ghi chú'];
    expectWorkbook(await run(first), [{ name: 'Columns', columns: COLUMNS, rows: expectedList(first) }]);
    expectWorkbook(await run(second), [{ name: 'Columns', columns: COLUMNS, rows: expectedList(second) }]);
  });

  test('a real use: Input, List columns, Check that no column of the file is the unwanted one', async ({ page }) => {
    const names = ['Id', 'Name', 'Hours', 'Secret'];
    const reply = await runGenerated(page, {
      inputs: ['File'],
      files: { File: { name: 'people.csv', text: csvOf(names, [row(names, 1)]) } },
      nodes: [
        { id: 'list', type: 'column_list', settings: {} },
        { id: 'check', type: 'check', settings: { rules: [{ name: 'Not Secret', condition: '[Column name] <> "Secret"', message: 'The column Secret must not be in the file.' }], stop: false } },
      ],
      edges: [{ source: 'in_File', target: 'list' }, { source: 'list', target: 'check' }],
      outputs: [{ sheet: 'Fine', from: 'check', handle: 'ok' }],
    });
    // The rows that pass: every column but the unwanted one, with the Position that it has in the file.
    expectWorkbook(reply, [{ name: 'Fine', columns: COLUMNS, rows: expectedList(names).filter((r) => r[1] !== 'Secret') }]);
  });
});
