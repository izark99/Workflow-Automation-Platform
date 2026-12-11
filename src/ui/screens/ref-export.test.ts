import { describe, expect, it } from 'vitest';
import { seedSnapshot } from '../../store/seed';
import { csvBytes, exportRefTable, readRefTableFile, xlsxBytes } from '../../engine/reftable-io';
import { buildExportFile } from './ref-export';

const table = seedSnapshot().refTables[0]!;

describe('buildExportFile', () => {
  it('makes the xlsx and csv of the open version with the names of SPEC 21.1', async () => {
    const v = table.versions[0]!;
    const x = await buildExportFile('xlsx', table, v.versionNo);
    const c = await buildExportFile('csv', table, v.versionNo);
    expect(x.ok && x.file.fileName).toBe(`${table.name}-v${v.versionNo}.xlsx`);
    expect(c.ok && c.file.fileName).toBe(`${table.name}-v${v.versionNo}.csv`);
    expect(x.ok && x.file.bytes).toEqual(xlsxBytes(table.name, v.columns, v.rows));
    expect(c.ok && c.file.bytes).toEqual(csvBytes(v.columns, v.rows));
  });
  it('makes the table file with every version, and it reads back', async () => {
    const t = await buildExportFile('table', table, 1);
    expect(t.ok).toBe(true);
    if (!t.ok) return;
    expect(t.file.fileName).toBe(`${table.name}.reftable.json`);
    const out = exportRefTable(table);
    expect(out.ok && new TextDecoder().decode(t.file.bytes)).toBe(out.ok ? out.text : '');
    const r = readRefTableFile(new TextDecoder().decode(t.file.bytes));
    expect(r.ok && r.table.versions.length).toBe(table.versions.length);
  });
  it('says too large for a table file above the limit', async () => {
    const big = { ...table, versions: [{ ...table.versions[0]!, columns: [{ name: 'c', type: 'text' as const }], rows: Array.from({ length: 42 }, () => ['x'.repeat(1_000_000)]) }] };
    const r = await buildExportFile('table', big, 1);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.sizeMb).toBeGreaterThan(r.maxMb);
  });
});
