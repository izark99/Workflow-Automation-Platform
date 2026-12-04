import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { createNodeRunner } from '../runner/node-runner';
import { EngineError, type SqlRunner, type TableData } from '../types';
import { loadInputFile, parseInputSettings, type FileSource } from './load';

// SPEC 19.2: the three modes of the columns of an Input step. All: no list. Chosen: the list `expect`, which leaves the other columns out. Except: the list `exclude`.

let runner: SqlRunner;
beforeAll(async () => {
  runner = await createNodeRunner();
});
afterAll(async () => {
  await runner.close();
});

function xlsxFile(aoa: unknown[][]): FileSource {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa, { cellDates: true }), 'Data');
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx', cellDates: true }) as ArrayBuffer;
  const blob = new Blob([bytes]);
  return { name: 'a.xlsx', size: blob.size, blob };
}
function csvFile(aoa: unknown[][]): FileSource {
  const text = aoa.map((r) => r.map((c) => (c === null || c === undefined ? '' : /[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(',')).join('\n');
  const blob = new Blob([text]);
  return { name: 'a.csv', size: blob.size, blob };
}

let counter = 0;
async function load(file: FileSource, settings: Record<string, unknown> = {}): Promise<TableData> {
  const table = await loadInputFile(runner, file, parseInputSettings({ key: 'k', ...settings }, 'n'), `m_${++counter}`);
  const res = await runner.query(`SELECT * FROM "${table.relation}"`);
  return { columns: table.columns, rows: res.rows as TableData['rows'] };
}
const names = (t: TableData) => t.columns.map((c) => c.name);
const fail = async (file: FileSource, settings: Record<string, unknown>): Promise<EngineError> => (await load(file, settings).catch((e: unknown) => e)) as EngineError;

const AOA = [
  ['Code', 'Name', 'Amount', 'Note'],
  ['A1', 'Alpha', 10, 'x'],
  ['B2', 'Beta', 20, null],
  ['C3', 'Gamma', 30, 'z'],
];
const both: [string, (a: unknown[][]) => FileSource][] = [['xlsx', xlsxFile], ['csv', csvFile]];

describe.each(both)('the three modes on %s', (_kind, make) => {
  it('all columns: no list reads every column as before', async () => {
    const t = await load(make(AOA));
    expect(names(t)).toEqual(['Code', 'Name', 'Amount', 'Note']);
    expect(t.rows.length).toBe(3);
  });

  it('chosen: leaves the other columns out and keeps the order of the file, not the order of the list', async () => {
    const t = await load(make(AOA), { expect: ['Amount', 'Code'] });
    expect(names(t)).toEqual(['Code', 'Amount']);
    expect(t.rows).toEqual([['A1', 10], ['B2', 20], ['C3', 30]]);
  });

  it('chosen: names match without regard to case, and a missing one stops with the message that says what the file has', async () => {
    expect(names(await load(make(AOA), { expect: ['amount', 'CODE'] }))).toEqual(['Code', 'Amount']);
    const err = await fail(make(AOA), { expect: ['Code', 'Salary'] });
    expect(err).toBeInstanceOf(EngineError);
    expect(err.message).toMatch(/Salary/);
    expect(err.message).toMatch(/Code, Name, Amount, Note/);
  });

  it('except: leaves the listed columns out, without regard to case, and ignores a name that is not in the file', async () => {
    const t = await load(make(AOA), { exclude: ['NOTE', 'name', 'Does not exist'] });
    expect(names(t)).toEqual(['Code', 'Amount']);
    expect(t.rows).toEqual([['A1', 10], ['B2', 20], ['C3', 30]]);
  });

  it('except: every column left out is an error that says so and what to do', async () => {
    const err = await fail(make(AOA), { exclude: ['Code', 'Name', 'Amount', 'Note'] });
    expect(err).toBeInstanceOf(EngineError);
    expect(err.message).toMatch(/no column/i);
    expect(err.message).toMatch(/Change it|Leave out fewer|Choose/i);
  });

  it('a left-out column cannot be filled down or used to ignore rows', async () => {
    for (const mode of [{ exclude: ['Name'] }, { expect: ['Code', 'Amount'] }]) {
      const down = await fail(make(AOA), { ...mode, fillDown: ['Name'] });
      expect(down.message, JSON.stringify(mode)).toMatch(/left out/i);
      expect(down.message).toMatch(/Name/);
      const skip = await fail(make(AOA), { ...mode, ignoreRows: [{ column: 'Name', text: 'Beta' }] });
      expect(skip.message, JSON.stringify(mode)).toMatch(/left out/i);
    }
  });

  it('fill down and rows to ignore still work on a column that stays', async () => {
    const aoa = [['Code', 'Name', 'Amount'], ['A1', 'Alpha', 1], [null, 'Beta', 2], ['C3', 'Subtotal', 3]];
    const t = await load(make(aoa), { exclude: ['Name'], fillDown: ['Code'], ignoreRows: [{ column: 'Amount', text: '3' }] });
    expect(t.rows).toEqual([['A1', 1], ['A1', 2]]);
  });

  it('the row number column is added after the kept columns, and a left-out column may have its name', async () => {
    const aoa = [['Code', 'row'], ['A1', 'x'], ['B2', 'y']];
    const t = await load(make(aoa), { exclude: ['row'], rowNumberColumn: 'row' });
    expect(names(t)).toEqual(['Code', 'row']);
    expect(t.rows).toEqual([['A1', 2], ['B2', 3]]);
  });

  it('the rows are the rows of the table in the file: a row that holds data only in a left-out column stays, with empty cells', async () => {
    const aoa = [['Code', 'Note'], ['A1', null], [null, 'only a note'], ['C3', 'z']];
    const t = await load(make(aoa), { exclude: ['Note'] });
    expect(t.rows).toEqual([['A1'], [null], ['C3']]);
  });

  it('the type of a column comes from the columns that stay', async () => {
    const aoa = [['Id', 'Mixed', 'Hours'], [1, 'a', 5], [2, 'b', 6]];
    const t = await load(make(aoa), { exclude: ['Mixed'] });
    expect(t.columns).toEqual([{ name: 'Id', type: 'number' }, { name: 'Hours', type: 'number' }]);
  });

  it('a region: the lists work on the names of the region, after the first column and the header row', async () => {
    const aoa = [['Title', null, null, null], [null, 'Code', 'Name', 'Amount'], [null, 'A1', 'Alpha', 10]];
    expect(names(await load(make(aoa), { headerRow: 2, firstColumn: 2, exclude: ['Name'] }))).toEqual(['Code', 'Amount']);
    expect(names(await load(make(aoa), { headerRow: 2, firstColumn: 2, expect: ['Amount'] }))).toEqual(['Amount']);
  });

  it('a second file with other columns: all and except follow it, chosen stops with the message', async () => {
    const other = [['Code', 'Amount', 'Bonus'], ['A1', 10, 3]];
    expect(names(await load(make(other)))).toEqual(['Code', 'Amount', 'Bonus']);
    expect(names(await load(make(other), { exclude: ['Note'] }))).toEqual(['Code', 'Amount', 'Bonus']);
    const err = await fail(make(other), { expect: ['Code', 'Amount', 'Note'] });
    expect(err.message).toMatch(/Note/);
  });
});

describe('xlsx and csv give the same table in each mode', () => {
  it.each([{}, { expect: ['Amount', 'Code'] }, { exclude: ['Name', 'Note'] }])('settings %j', async (settings) => {
    const x = await load(xlsxFile(AOA), settings);
    const c = await load(csvFile(AOA), settings);
    expect(c.columns).toEqual(x.columns);
    expect(c.rows).toEqual(x.rows);
  });
});

describe('the settings', () => {
  it('exclude is a list of names, empty when there is none', () => {
    expect(parseInputSettings({ key: 'k' }, 'n').exclude).toEqual([]);
    expect(parseInputSettings({ key: 'k', exclude: ['A', 'B'] }, 'n').exclude).toEqual(['A', 'B']);
  });
  it('refuses an exclude that is not a list of names', () => {
    for (const bad of ['A', [''], [3], [null]]) expect(() => parseInputSettings({ key: 'k', exclude: bad }, 'n'), JSON.stringify(bad)).toThrow(/exclude/);
  });
  it('refuses expect and exclude together, and says to keep one', () => {
    expect(() => parseInputSettings({ key: 'k', expect: ['A'], exclude: ['B'] }, 'n')).toThrow(/expect.*exclude|exclude.*expect/);
    expect(() => parseInputSettings({ key: 'k', expect: [], exclude: ['B'] }, 'n')).not.toThrow();
    expect(() => parseInputSettings({ key: 'k', expect: ['A'], exclude: [] }, 'n')).not.toThrow();
  });
});
