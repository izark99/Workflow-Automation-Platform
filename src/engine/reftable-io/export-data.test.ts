import { describe, expect, it } from 'vitest';
import type { Cell, Column } from '../types';
import { convertRows, guessTypes, headerNames, parseCsv, prepareImport } from '../refimport';
import type { Grid } from '../refimport';
import { BOM, csvBytes, csvField, csvText, numberText, safeFileBase, tableFileName, versionFileName } from './export-data';

const cols: Column[] = [
  { name: 'Code', type: 'text' },
  { name: 'Limit', type: 'number' },
  { name: 'From', type: 'date' },
  { name: 'Active', type: 'boolean' },
];

describe('csvText', () => {
  it('writes the BOM, a header row, CRLF line ends and a final line end', () => {
    const rows: Cell[][] = [['A1', 12.5, '2026-09-30', true], ['B2', 0, '2026-10-01', false]];
    expect(csvText(cols, rows)).toBe(`${BOM}Code,Limit,From,Active\r\nA1,12.5,2026-09-30,true\r\nB2,0,2026-10-01,false\r\n`);
  });
  it('writes an empty cell as nothing and keeps the column count', () => {
    expect(csvText(cols, [[null, null, null, null], ['x']])).toBe(`${BOM}Code,Limit,From,Active\r\n,,,\r\nx,,,\r\n`);
  });
  it('quotes a field with a comma, a quote or a line break, and doubles the quotes', () => {
    expect(csvText([{ name: 'a,b', type: 'text' }, { name: 'n"q', type: 'text' }], [['x, y', 'say "hi"'], ['one\ntwo', 'three\r\nfour']])).toBe(
      `${BOM}"a,b","n""q"\r\n"x, y","say ""hi"""\r\n"one\ntwo","three\r\nfour"\r\n`,
    );
    expect(csvField('plain')).toBe('plain');
  });
  it('keeps accents and writes the bytes as UTF-8 with the BOM first', () => {
    const bytes = csvBytes([{ name: 'Tên', type: 'text' }], [['Nguyễn Văn Á']]);
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)).toBe(`${BOM}Tên\r\nNguyễn Văn Á\r\n`);
  });
  it('gives the same bytes for the same input', () => {
    const rows: Cell[][] = [['A', 1, '2026-01-01', true]];
    expect(csvBytes(cols, rows)).toEqual(csvBytes(cols, rows));
  });
  it('writes a table with no rows as the header only', () => {
    expect(csvText(cols, [])).toBe(`${BOM}Code,Limit,From,Active\r\n`);
  });
});

describe('numberText', () => {
  it('writes plain digits, also for numbers that JavaScript prints with an exponent', () => {
    expect(numberText(12)).toBe('12');
    expect(numberText(-0.5)).toBe('-0.5');
    expect(numberText(1e21)).toBe('1000000000000000000000');
    expect(numberText(1.5e21)).toBe('1500000000000000000000');
    expect(numberText(1e-7)).toBe('0.0000001');
    expect(numberText(-1.25e-7)).toBe('-0.000000125');
    expect(numberText(1.2345e22)).toBe('12345000000000000000000');
  });
});

describe('file names', () => {
  it('names a version file after the table and the version number', () => {
    expect(versionFileName('Overtime limits', 3, 'xlsx')).toBe('Overtime limits-v3.xlsx');
    expect(versionFileName('Overtime limits', 3, 'csv')).toBe('Overtime limits-v3.csv');
    expect(tableFileName('Overtime limits')).toBe('Overtime limits.reftable.json');
  });
  it('turns the characters a file system refuses into a dash and drops control characters', () => {
    expect(safeFileBase('a/b\\c:d*e?f"g<h>i|j')).toBe('a-b-c-d-e-f-g-h-i-j');
    expect(safeFileBase('line\nbreak\u0000')).toBe('linebreak');
  });
  it('cuts the base to 80 characters and never gives an empty base or a hidden file', () => {
    expect(Array.from(safeFileBase('x'.repeat(200)))).toHaveLength(80);
    expect(safeFileBase('   ')).toBe('table');
    expect(safeFileBase('..hidden')).toBe('hidden');
    expect(versionFileName('x'.repeat(200), 12, 'csv')).toBe(`${'x'.repeat(80)}-v12.csv`);
  });
});

describe('the round trip with the Phase 5 reader', () => {
  const readBack = (columns: Column[], rows: Cell[][]) => {
    const bytes = csvBytes(columns, rows);
    const text = new TextDecoder().decode(bytes);
    const grid: Grid = { rows: parseCsv(text), typed: false, truncated: false };
    return { grid, names: headerNames(grid, 1) };
  };

  it('reads back the same columns, types and rows', () => {
    const rows: Cell[][] = [
      ['A1', 12.5, '2026-09-30', true],
      ['Nguyễn, "Văn"', -3, '2026-10-01', false],
      ['two\nlines', 1e21, '2026-02-28', true],
      ['tail', 1e-7, '2024-02-29', false],
      ['  ', null, null, null].map((c, i) => (i === 0 ? 'z' : c)),
    ];
    const { grid, names } = readBack(cols, rows);
    expect(names).toEqual(cols.map((c) => c.name));
    expect(guessTypes(grid, 1, cols.length)).toEqual(cols.map((c) => c.type));
    const prepared = prepareImport(grid, 1, cols);
    expect(prepared.ok).toBe(true);
    if (prepared.ok) {
      expect(prepared.columns).toEqual(cols);
      expect(prepared.rows).toEqual(rows.map((r) => r.map((c) => (typeof c === 'number' ? Number(numberText(c)) : c))));
    }
  });

  it('reads a text column of hard text with the types the table says', () => {
    const textCols: Column[] = [{ name: 'Code', type: 'text' }, { name: 'Note', type: 'text' }];
    const rows: Cell[][] = [['007', 'true'], ['2026-09-30', '12'], ['a', 'b']];
    const { grid } = readBack(textCols, rows);
    const prepared = prepareImport(grid, 1, textCols);
    expect(prepared.ok && prepared.rows).toEqual(rows);
    // The converter keeps the text as it is, whatever it looks like.
    expect(convertRows(grid, 1, textCols).problemCount).toBe(0);
  });
});
