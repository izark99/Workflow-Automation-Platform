import { describe, expect, it } from 'vitest';
import type { Cell } from '../types';
import { MAX_TABLE_FILE_BYTES, exportRefTable } from './table-file';
import type { ExportableTable } from './table-file';

const table: ExportableTable = {
  name: 'Overtime limits',
  description: 'Limits per grade',
  versions: [
    { versionNo: 2, validFrom: '2026-10-01', validTo: null, status: 'draft', columns: [{ name: 'Grade', type: 'text' }, { name: 'Limit', type: 'number' }], rows: [['A', 40], ['B', null]] },
    { versionNo: 1, validFrom: '2026-01-01', validTo: '2026-09-30', status: 'published', columns: [{ name: 'Grade', type: 'text' }, { name: 'Limit', type: 'number' }], rows: [['A', 30]] },
  ],
};

describe('exportRefTable', () => {
  it('writes the keys in the order of the spec, with 2 spaces, a final line break and the versions by number', () => {
    const r = exportRefTable(table);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.text.endsWith('}\n')).toBe(true);
    expect(r.text.startsWith('{\n  "format": "data-flow-reference-table",\n  "formatVersion": 1,\n  "name": "Overtime limits",\n  "description": "Limits per grade",\n  "versions": [\n    {\n      "versionNo": 1,')).toBe(true);
    const parsed = JSON.parse(r.text);
    expect(Object.keys(parsed)).toEqual(['format', 'formatVersion', 'name', 'description', 'versions']);
    expect(Object.keys(parsed.versions[0])).toEqual(['versionNo', 'validFrom', 'validTo', 'status', 'columns', 'rows']);
    expect(parsed.versions.map((v: { versionNo: number }) => v.versionNo)).toEqual([1, 2]);
    expect(parsed.versions[0].validTo).toBe('2026-09-30');
    expect(parsed.versions[1].validTo).toBeNull();
    expect(parsed.versions[1].rows).toEqual([['A', 40], ['B', null]]);
    expect(r.fileName).toBe('Overtime limits.reftable.json');
  });

  it('holds no id, no link and no notice, whatever the record carries', () => {
    const record = { ...table, id: 'ref-7', link: { tableId: 'x', column: 'c', keyColumn: 'k' }, notice: 'n', versions: table.versions.map((v) => ({ ...v, id: 'v1' })) };
    const r = exportRefTable(record);
    expect(r.ok && r.text).not.toMatch(/ref-7|"link"|"notice"|"id"|keyColumn/);
  });

  it('gives the same bytes for the same input, and pads a short row with null', () => {
    const short: ExportableTable = { ...table, versions: [{ ...table.versions[1]!, rows: [['A']] }] };
    const a = exportRefTable(short);
    const b = exportRefTable(structuredClone(short));
    expect(a).toEqual(b);
    expect(a.ok && JSON.parse(a.text).versions[0].rows).toEqual([['A', null]]);
  });

  it('keeps accents, quotes, line breaks and booleans in the cells', () => {
    const cells: Cell[] = ['Nguyễn "Văn"\nline', true, false, 0.1, null];
    const t: ExportableTable = { name: 'T', description: '', versions: [{ ...table.versions[1]!, columns: cells.map((_, i) => ({ name: `c${i}`, type: 'text' as const })), rows: [cells] }] };
    const r = exportRefTable(t);
    expect(r.ok && JSON.parse(r.text).versions[0].rows[0]).toEqual(cells);
  });

  it('refuses a file above 40 MB and says how large it would be', () => {
    const big = 'x'.repeat(1_000_000);
    const rows: Cell[][] = Array.from({ length: 42 }, () => [big]);
    const r = exportRefTable({ name: 'Big', description: '', versions: [{ ...table.versions[1]!, columns: [{ name: 'c', type: 'text' }], rows }] });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reason).toBe('tooLarge');
      expect(r.maxBytes).toBe(MAX_TABLE_FILE_BYTES);
      expect(r.bytes).toBeGreaterThan(MAX_TABLE_FILE_BYTES);
    }
  });
});
