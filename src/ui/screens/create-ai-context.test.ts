import { describe, expect, it } from 'vitest';
import { csvFile, xlsxFile } from '../../../scripts/lib/refimport-fixtures';
import type { RefTableView } from '../../store/types';
import { MAX_CONTEXT_FILES, MAX_LABEL, MAX_REQUEST, MIN_REQUEST, briefFiles, briefTables, canAddFile, headerRowProblem, labelFromFileName, readFileColumns, repeatedColumns, requestProblem, tableColumns, toggleColumn } from './create-ai-context';
import type { ContextFile } from './create-ai-context';

const SENTINEL = 'SENTINEL-4f9a-VALUE';

describe('the request', () => {
  it('needs 20 to 4,000 characters, trimmed, counted as characters', () => {
    expect(requestProblem('')).toBe('tooShort');
    expect(requestProblem(`  ${'a'.repeat(MIN_REQUEST - 1)}  `)).toBe('tooShort');
    expect(requestProblem('a'.repeat(MIN_REQUEST))).toBeNull();
    expect(requestProblem('a'.repeat(MAX_REQUEST))).toBeNull();
    expect(requestProblem('a'.repeat(MAX_REQUEST + 1))).toBe('tooLong');
    // A letter outside the basic plane counts once.
    expect(requestProblem('😀'.repeat(MAX_REQUEST))).toBeNull();
  });
});

describe('reading the columns of a file', () => {
  it('reads the names of a csv file and returns no row', async () => {
    const file = csvFile('giờ công.csv', `Mã NV,Họ và tên,"He said ""hi"""\n${SENTINEL},${SENTINEL}2,${SENTINEL}3\n`);
    const result = await readFileColumns(file);
    expect(result).toEqual({ sheets: [], sheet: '', headerRow: 1, columns: ['Mã NV', 'Họ và tên', 'He said "hi"'] });
    expect(JSON.stringify(result)).not.toContain(SENTINEL);
  });

  it('reads the sheet and the header row that are chosen, from an xlsx file, and no cell of the data gets through', async () => {
    const file = xlsxFile('book.xlsx', [
      { name: 'Cover', rows: [['Nothing here']] },
      { name: 'Data', rows: [['Title', SENTINEL], [SENTINEL, null], ['Id', 'Name', 'Hours'], [SENTINEL, SENTINEL, SENTINEL]] },
    ]);
    const first = await readFileColumns(file);
    expect(first.sheets).toEqual(['Cover', 'Data']);
    expect(first.sheet).toBe('Cover');
    const result = await readFileColumns(file, { sheet: 'Data', headerRow: 3 });
    expect(result).toEqual({ sheets: ['Cover', 'Data'], sheet: 'Data', headerRow: 3, columns: ['Id', 'Name', 'Hours'] });
    // A header row above the data holds the title, which is a name like any other.
    expect((await readFileColumns(file, { sheet: 'Data', headerRow: 1 })).columns).toContain('Title');
    expect(JSON.stringify(result)).not.toContain(SENTINEL);
  });

  it('names a blank header cell "Column N" like the Input step, drops trailing blanks, and keeps names that differ by case', async () => {
    const result = await readFileColumns(csvFile('a.csv', 'Hours,,hours,Total,,\n1,2,3,4,5,6\n'));
    expect(result.columns).toEqual(['Hours', 'Column 2', 'hours', 'Total']);
    expect(repeatedColumns(result.columns)).toEqual([]);
    expect(repeatedColumns(['A', 'B', 'A', 'A'])).toEqual(['A']);
  });

  it('gives no column for a file with no header row, and refuses a file that is not a table', async () => {
    expect((await readFileColumns(csvFile('empty.csv', ''))).columns).toEqual([]);
    expect((await readFileColumns(csvFile('short.csv', 'a,b\n1,2\n'), { headerRow: 9 })).columns).toEqual([]);
    await expect(readFileColumns(new File(['x'], 'notes.txt'))).rejects.toBeDefined();
  });

  it('checks the header row and the number of files', () => {
    expect(headerRowProblem(0)).toBe(true);
    expect(headerRowProblem(1.5)).toBe(true);
    expect(headerRowProblem(3)).toBe(false);
    const file: ContextFile = { id: '1', fileName: 'a.csv', label: 'a', sheets: [], sheet: '', headerRow: 1, columns: ['x'], leftOut: [] };
    expect(canAddFile(Array.from({ length: MAX_CONTEXT_FILES - 1 }, () => file))).toBe(true);
    expect(canAddFile(Array.from({ length: MAX_CONTEXT_FILES }, () => file))).toBe(false);
  });
});

describe('the files as the brief takes them', () => {
  const file: ContextFile = { id: '1', fileName: 'Giờ công tháng 9.xlsx', label: 'Giờ công tháng 9', sheets: ['S'], sheet: 'S', headerRow: 2, columns: ['A', 'a', 'B'], leftOut: [] };

  it('suggests the file name without its extension as the label, cut to the limit', () => {
    expect(labelFromFileName('Orders.CSV')).toBe('Orders');
    expect(labelFromFileName('a.b.xlsx')).toBe('a.b');
    expect(Array.from(labelFromFileName(`${'x'.repeat(200)}.csv`))).toHaveLength(MAX_LABEL);
  });

  it('leaves a name out and puts it back, names that differ by case apart', () => {
    const out = toggleColumn(file, 'a');
    expect(briefFiles([out])[0]!.columns).toEqual(['A', 'B']);
    expect(briefFiles([toggleColumn(out, 'a')])[0]!.columns).toEqual(['A', 'a', 'B']);
  });

  it('uses the edited label, the file name when the label is blank, and carries the sheet and the header row', () => {
    expect(briefFiles([{ ...file, label: '  Timesheet ' }])).toEqual([{ label: 'Timesheet', sheet: 'S', headerRow: 2, columns: ['A', 'a', 'B'] }]);
    expect(briefFiles([{ ...file, label: ' ' }])[0]!.label).toBe('Giờ công tháng 9');
    expect(briefFiles([])).toEqual([]);
  });

  it('can hold a file with no column left', () => {
    expect(briefFiles([{ ...file, columns: [] }])[0]!.columns).toEqual([]);
  });
});

describe('the reference tables', () => {
  const version = (versionNo: number, status: 'draft' | 'published', names: string[]) => ({ versionNo, validFrom: '2026-01-01', validTo: null, status, columns: names.map((name) => ({ name, type: 'text' as const })), rows: [[SENTINEL]] });
  const table = (id: string, name: string, versions: ReturnType<typeof version>[]): RefTableView => ({ id, name, description: `About ${name}`, versions, usedBy: [] });
  const readable = table('1', 'OT limits', [version(1, 'published', ['period', 'limit']), version(2, 'published', ['period', 'limit_hours']), version(3, 'draft', ['x'])]);
  const hidden = table('2', 'Salaries', []);

  it('gives the columns of the newest published version, and of the newest when none is published', () => {
    expect(tableColumns(readable)).toEqual(['period', 'limit_hours']);
    expect(tableColumns(table('3', 'D', [version(1, 'draft', ['a']), version(2, 'draft', ['b'])]))).toEqual(['b']);
  });

  it('gives a table the person may not read as a name and a description, with no columns', () => {
    expect(tableColumns(hidden)).toBeUndefined();
    const result = briefTables([readable, hidden], new Set(['1', '2']));
    expect(result).toEqual([
      { name: 'OT limits', description: 'About OT limits', columns: ['period', 'limit_hours'] },
      { name: 'Salaries', description: 'About Salaries' },
    ]);
    expect('columns' in result[1]!).toBe(false);
  });

  it('adds only the ticked tables, in the order of the list, and no row', () => {
    expect(briefTables([readable, hidden], new Set())).toEqual([]);
    expect(briefTables([readable, hidden], new Set(['2'])).map((t) => t.name)).toEqual(['Salaries']);
    expect(JSON.stringify(briefTables([readable, hidden], new Set(['1', '2'])))).not.toContain(SENTINEL);
  });
});
