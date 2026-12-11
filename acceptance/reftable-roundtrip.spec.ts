import { expect, test } from '@playwright/test';
import type { Cell, Column, ColumnType } from '../src/engine/types';
import { guessTypes, headerNames, parseCsv, prepareImport, readGrid } from '../src/engine/refimport';
import { csvBytes, readRefTableFile, tableFileName, xlsxBytes } from '../src/engine/reftable-io';
import type { ExportableTable } from '../src/engine/reftable-io';
import { namedBlob } from '../scripts/lib/refimport-fixtures';

// G1 of Phase 14 (SPEC 21.7): a generated table goes out as a table file, an xlsx file and a csv file and comes back the same. The tables are made here
// by a seeded generator; nothing is read from `testcase/`. The data files go through the Phase 5 reader with the types of the table.

/** A small seeded generator, so a failure can be run again. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HARD_TEXT = ['Nguyễn Văn Á', 'a, b', 'say "hi"', 'two\nlines', 'tail\r\nbreak', '007', 'true', '2026-09-30', '12.5', ' padded ', 'Phòng Kế toán – Tài chính', "O'Brien", '[OT hours]', '=SUM(A1)', 'ü & more'];
const TYPES: ColumnType[] = ['text', 'number', 'date', 'boolean'];

function cellOf(type: ColumnType, r: () => number, rowNo: number, first: boolean): Cell {
  if (!first && r() < 0.15) return null; // empty cells
  if (type === 'text') return r() < 0.5 ? HARD_TEXT[Math.floor(r() * HARD_TEXT.length)]! : `row ${rowNo} ${Math.floor(r() * 1e6)}`;
  if (type === 'number') {
    const k = r();
    if (k < 0.3) return Math.floor(r() * 2000) - 1000;
    if (k < 0.6) return Math.round(r() * 1e6) / 100;
    if (k < 0.7) return 1e-7 * Math.ceil(r() * 9);
    if (k < 0.8) return 1e15 + Math.floor(r() * 1000);
    return -Math.round(r() * 1e4) / 8 + 0; // never negative zero
  }
  if (type === 'date') return new Date(Date.UTC(2020, 0, 1) + Math.floor(r() * 3650) * 86_400_000).toISOString().slice(0, 10);
  return r() < 0.5;
}

/** Rows of a table. The first column always holds text, so no row is empty (a csv or xlsx reader drops a row of empty cells). */
function makeRows(columns: Column[], count: number, r: () => number): Cell[][] {
  return Array.from({ length: count }, (_, i) => columns.map((c, ci) => cellOf(ci === 0 ? 'text' : c.type, r, i, ci === 0)));
}

const columnsOf = (n: number): Column[] => Array.from({ length: n }, (_, i) => ({ name: i === 0 ? 'Key, "main"' : `Column ${i} ${TYPES[i % 4]}`, type: i === 0 ? 'text' : TYPES[i % 4]! }));

function makeTable(name: string, versionCount: number, columnCount: number, rowCount: number, seed: number): ExportableTable {
  const r = rng(seed);
  const columns = columnsOf(columnCount);
  return {
    name,
    description: 'Mô tả\nline two, "quoted"',
    versions: Array.from({ length: versionCount }, (_, v) => ({
      versionNo: v + 1,
      validFrom: `202${6 + v}-01-01`,
      validTo: v === versionCount - 1 ? null : `202${6 + v}-12-31`,
      status: v === 0 ? ('published' as const) : ('draft' as const),
      columns,
      rows: makeRows(columns, rowCount, r),
    })),
  };
}

function expectSameTable(table: ExportableTable, text: string): void {
  const read = readRefTableFile(text);
  expect(read.ok).toBe(true);
  if (!read.ok) return;
  expect(read.table.name).toBe(table.name);
  expect(read.table.description).toBe(table.description);
  expect(read.table.versions).toHaveLength(table.versions.length);
  table.versions.forEach((v, i) => {
    const got = read.table.versions[i]!;
    expect(got.validFrom).toBe(v.validFrom);
    expect(got.validTo).toBe(v.validTo);
    expect(got.columns).toEqual(v.columns);
    expect(got.rows.length).toBe(v.rows.length);
    expect(got.rows).toEqual(v.rows); // cell by cell, in order
    expect('status' in got).toBe(false); // an import makes every version a draft
  });
  expect(read.warnings.filter((w) => w.code === 'publishedBecomesDraft')).toHaveLength(table.versions.filter((v) => v.status === 'published').length);
}

test.describe('table file round trip', () => {
  test('three versions with the four column types, hard text and empty cells', async () => {
    const table = makeTable('Overtime limits — Giới hạn', 3, 12, 400, 11);
    const { exportRefTable } = await import('../src/engine/reftable-io');
    const out = exportRefTable(table);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.fileName).toBe(tableFileName(table.name));
    expect(exportRefTable(structuredClone(table))).toEqual(out); // the same bytes for the same input
    expectSameTable(table, out.text);
  });

  test('one version of 50,000 rows', async () => {
    const table = makeTable('Long', 1, 5, 50_000, 22);
    const { exportRefTable } = await import('../src/engine/reftable-io');
    const out = exportRefTable(table);
    expect(out.ok).toBe(true);
    if (out.ok) expectSameTable(table, out.text);
  });

  test('100 columns, three versions', async () => {
    const table = makeTable('Wide', 3, 100, 1500, 33);
    const { exportRefTable } = await import('../src/engine/reftable-io');
    const out = exportRefTable(table);
    expect(out.ok).toBe(true);
    if (out.ok) expectSameTable(table, out.text);
  });
});

/** The Phase 5 way of reading a data file, with the types of the table. */
async function readBack(bytes: Uint8Array, name: string, columns: readonly Column[]): Promise<Cell[][]> {
  const grid = await readGrid(namedBlob(bytes as BlobPart, name));
  expect(headerNames(grid, 1)).toEqual(columns.map((c) => c.name));
  const prepared = prepareImport(grid, 1, [...columns]);
  expect(prepared.ok).toBe(true);
  if (!prepared.ok) throw new Error('the file did not import');
  expect(prepared.columns).toEqual([...columns]);
  return prepared.rows;
}

for (const shape of [
  { label: '50,000 rows of 5 columns', columns: 5, rows: 50_000, seed: 44 },
  { label: '100 columns of 2,000 rows', columns: 100, rows: 2_000, seed: 55 },
]) {
  test.describe(`data file round trip: ${shape.label}`, () => {
    const table = makeTable('Data', 1, shape.columns, shape.rows, shape.seed);
    const v = table.versions[0]!;
    const same = (rows: Cell[][], expected: readonly (readonly Cell[])[] = v.rows) => {
      expect(rows.length).toBe(expected.length);
      expect(rows).toEqual(expected);
    };
    // An xlsx cell holds a line feed for a line break (D186): a carriage return in a text comes back as a line feed.
    const lineFeeds = v.rows.map((row) => row.map((c) => (typeof c === 'string' ? c.replace(/\r\n?/g, '\n') : c)));

    test('xlsx', async () => {
      same(await readBack(xlsxBytes(table.name, v.columns, v.rows), 'Data-v1.xlsx', v.columns), lineFeeds);
    });

    test('csv', async () => {
      const bytes = csvBytes(v.columns, v.rows);
      same(await readBack(bytes, 'Data-v1.csv', v.columns));
    });
  });
}

test('a csv file with clear columns gets the types of the table back from the Phase 5 guess', async () => {
  const columns: Column[] = [{ name: 'Key', type: 'text' }, { name: 'N', type: 'number' }, { name: 'D', type: 'date' }, { name: 'B', type: 'boolean' }];
  const rows: Cell[][] = Array.from({ length: 200 }, (_, i) => [`key ${i}`, i / 4 - 20, `2026-0${(i % 9) + 1}-1${i % 9}`, i % 2 === 0]);
  const grid = { rows: parseCsv(new TextDecoder('utf-8', { ignoreBOM: false }).decode(csvBytes(columns, rows))), typed: false, truncated: false };
  expect(guessTypes(grid, 1, 4)).toEqual(columns.map((c) => c.type));
});
