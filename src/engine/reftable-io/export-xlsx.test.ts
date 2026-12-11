import { describe, expect, it } from 'vitest';
import type { Cell, Column } from '../types';
import { listSheets, prepareImport, readGrid } from '../refimport';
import { namedBlob } from '../../../scripts/lib/refimport-fixtures';
import { xlsxBytes } from './export-xlsx';

const cols: Column[] = [
  { name: 'Code', type: 'text' },
  { name: 'Limit', type: 'number' },
  { name: 'From', type: 'date' },
  { name: 'Active', type: 'boolean' },
];
const file = (bytes: Uint8Array, name = 'x.xlsx') => namedBlob(bytes as BlobPart, name);

describe('xlsxBytes', () => {
  it('reads back with the Phase 5 reader to the same columns, types and rows', async () => {
    const rows: Cell[][] = [
      ['A1', 12.5, '2026-09-30', true],
      ['007', -3, '2024-02-29', false],
      ['Nguyễn, "Văn"\nline', 0, '2026-01-01', true],
      ['only text', null, null, null],
      [null, 1e21, '1999-12-31', null],
    ];
    const grid = await readGrid(file(xlsxBytes('Limits', cols, rows)));
    expect(grid.typed).toBe(true);
    const prepared = prepareImport(grid, 1, cols);
    expect(prepared.ok && prepared.columns).toEqual(cols);
    expect(prepared.ok && prepared.rows).toEqual(rows);
  });

  it('puts one sheet in the file, named after the table with the refused characters removed and 31 characters at most', async () => {
    const name = 'Limits: [2026] / what? ' + 'x'.repeat(40);
    const sheets = await listSheets(file(xlsxBytes(name, cols, [])));
    expect(sheets).toHaveLength(1);
    expect(sheets[0]).not.toMatch(/[[\]:*?/\\]/);
    expect(sheets[0]!.length).toBeLessThanOrEqual(31);
    expect(sheets[0]!.startsWith('Limits 2026 what')).toBe(true);
  });

  it('writes a carriage return as a line feed, which the reader reads back as one', async () => {
    const grid = await readGrid(file(xlsxBytes('T', [{ name: 'c', type: 'text' }], [['a\r\nb'], ['c\rd']])));
    expect(grid.rows.slice(1)).toEqual([['a\nb'], ['c\nd']]);
  });

  it('reads a table with no rows as the header only', async () => {
    const grid = await readGrid(file(xlsxBytes('T', cols, [])));
    expect(grid.rows).toEqual([cols.map((c) => c.name)]);
  });

  it('gives the same bytes for the same input', () => {
    const rows: Cell[][] = [['A', 1, '2026-01-01', true]];
    expect(xlsxBytes('T', cols, rows)).toEqual(xlsxBytes('T', cols, rows));
  });

  it('keeps 5,000 rows and 100 columns of four types', async () => {
    const wide: Column[] = Array.from({ length: 100 }, (_, i) => ({ name: `c${i}`, type: (['text', 'number', 'date', 'boolean'] as const)[i % 4]! }));
    const rows: Cell[][] = Array.from({ length: 5000 }, (_, r) => wide.map((c, i) => (c.type === 'text' ? `t${r}-${i}` : c.type === 'number' ? r + i / 8 : c.type === 'date' ? `2026-0${(r % 9) + 1}-1${i % 9}` : r % 2 === 0)));
    const prepared = prepareImport(await readGrid(file(xlsxBytes('Wide', wide, rows))), 1, wide);
    expect(prepared.ok && prepared.rows).toEqual(rows);
  });
});
