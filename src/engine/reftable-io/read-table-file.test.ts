import { describe, expect, it } from 'vitest';
import { readRefTableFile } from './read-table-file';
import type { ReadError, ReadResult } from './read-table-file';
import { exportRefTable } from './table-file';
import type { ExportableTable } from './table-file';

const version = (over: Record<string, unknown> = {}) => ({
  versionNo: 1,
  validFrom: '2026-01-01',
  validTo: null,
  status: 'draft',
  columns: [{ name: 'Grade', type: 'text' }, { name: 'Limit', type: 'number' }, { name: 'From', type: 'date' }, { name: 'On', type: 'boolean' }],
  rows: [['A', 30, '2026-02-01', true], ['B', null, null, null]],
  ...over,
});
const file = (over: Record<string, unknown> = {}) => JSON.stringify({ format: 'data-flow-reference-table', formatVersion: 1, name: 'Limits', description: 'd', versions: [version()], ...over });
const errorsOf = (r: ReadResult): ReadError[] => (r.ok ? [] : r.errors);
const codes = (r: ReadResult): string[] => errorsOf(r).map((e) => e.code);

describe('readRefTableFile: a good file', () => {
  it('reads the name, description, versions, dates, columns and rows', () => {
    const r = readRefTableFile(file());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.table.name).toBe('Limits');
    expect(r.table.description).toBe('d');
    expect(r.table.versions).toHaveLength(1);
    expect(r.table.versions[0]!.validTo).toBeNull();
    expect(r.table.versions[0]!.columns.map((c) => c.type)).toEqual(['text', 'number', 'date', 'boolean']);
    expect(r.table.versions[0]!.rows).toEqual([['A', 30, '2026-02-01', true], ['B', null, null, null]]);
    expect(r.warnings).toEqual([]);
  });
  it('accepts a missing description and trims the name', () => {
    const r = readRefTableFile(file({ name: '  Limits  ', description: undefined }));
    expect(r.ok && r.table.name).toBe('Limits');
    expect(r.ok && r.table.description).toBe('');
  });
});

describe('readRefTableFile: the checks in order', () => {
  it('refuses a file above 40 MB before it parses it', () => {
    const r = readRefTableFile(`"${'x'.repeat(41 * 1024 * 1024)}"`);
    expect(codes(r)).toEqual(['tooLarge']);
  });
  it('says where a file that is not JSON fails', () => {
    const r = readRefTableFile('{\n  "format": \n  oops }');
    expect(codes(r)).toEqual(['notJson']);
    expect(errorsOf(r)[0]!.position.line).toBe(3);
  });
  it('refuses a file of another format, and a newer formatVersion with its own error', () => {
    expect(codes(readRefTableFile('[]'))).toEqual(['notATableFile']);
    expect(codes(readRefTableFile(file({ format: 'other' })))).toEqual(['notATableFile']);
    expect(codes(readRefTableFile(file({ formatVersion: 'x' })))).toEqual(['notATableFile']);
    const newer = readRefTableFile(file({ formatVersion: 2 }));
    expect(codes(newer)).toEqual(['newerFormat']);
    expect(errorsOf(newer)[0]!.params).toEqual({ found: 2, supported: 1 });
  });
  it('checks the name (1 to 100 characters) and the description', () => {
    expect(codes(readRefTableFile(file({ name: '   ' })))).toEqual(['nameMissing']);
    expect(codes(readRefTableFile(file({ name: 5 })))).toEqual(['nameMissing']);
    expect(codes(readRefTableFile(file({ name: 'x'.repeat(101) })))).toEqual(['nameTooLong']);
    expect(readRefTableFile(file({ name: 'x'.repeat(100) })).ok).toBe(true);
    expect(codes(readRefTableFile(file({ description: 5 })))).toEqual(['descriptionNotText']);
  });
  it('wants 1 to 20 versions', () => {
    expect(codes(readRefTableFile(file({ versions: [] })))).toEqual(['versionsMissing']);
    expect(codes(readRefTableFile(file({ versions: undefined })))).toEqual(['versionsMissing']);
    expect(codes(readRefTableFile(file({ versions: Array.from({ length: 21 }, () => version()) })))).toEqual(['tooManyVersions']);
    expect(readRefTableFile(file({ versions: Array.from({ length: 20 }, () => version()) })).ok).toBe(true);
    expect(codes(readRefTableFile(file({ versions: [5] })))).toEqual(['versionNotObject']);
  });
  it('checks the dates of each version', () => {
    expect(codes(readRefTableFile(file({ versions: [version({ validFrom: '2026-02-30' })] })))).toEqual(['dateInvalid']);
    expect(codes(readRefTableFile(file({ versions: [version({ validFrom: undefined })] })))).toEqual(['dateInvalid']);
    expect(codes(readRefTableFile(file({ versions: [version({ validTo: 'soon' })] })))).toEqual(['dateInvalid']);
    const order = readRefTableFile(file({ versions: [version({ validFrom: '2026-05-01', validTo: '2026-04-30' })] }));
    expect(codes(order)).toEqual(['dateOrder']);
    expect(errorsOf(order)[0]!.position).toEqual({ version: 1 });
    expect(readRefTableFile(file({ versions: [version({ validFrom: '2026-05-01', validTo: '2026-05-01' })] })).ok).toBe(true);
  });
  it('checks the columns: 1 to 100, names not empty and not repeated without case, a known type', () => {
    expect(codes(readRefTableFile(file({ versions: [version({ columns: [], rows: [] })] })))).toEqual(['columnsMissing']);
    const many = Array.from({ length: 101 }, (_, i) => ({ name: `c${i}`, type: 'text' }));
    expect(codes(readRefTableFile(file({ versions: [version({ columns: many, rows: [] })] })))).toEqual(['tooManyColumns']);
    const cols = (c: unknown[]) => file({ versions: [version({ columns: c, rows: [] })] });
    expect(codes(readRefTableFile(cols([{ name: ' ', type: 'text' }])))).toEqual(['columnNameEmpty']);
    const rep = readRefTableFile(cols([{ name: 'Limit', type: 'text' }, { name: 'LIMIT', type: 'text' }]));
    expect(codes(rep)).toEqual(['columnNameRepeated']);
    expect(errorsOf(rep)[0]!.params).toEqual({ name: 'LIMIT', first: 1, second: 2 });
    expect(codes(readRefTableFile(cols([{ name: 'A', type: 'money' }])))).toEqual(['columnTypeUnknown']);
    expect(codes(readRefTableFile(cols([5])))).toEqual(['columnInvalid']);
  });
  it('checks the rows: at most 50,000, each a list as long as the columns', () => {
    expect(codes(readRefTableFile(file({ versions: [version({ rows: 'x' })] })))).toEqual(['rowsMissing']);
    const huge = Array.from({ length: 50_001 }, () => ['A', 1, null, null]);
    expect(codes(readRefTableFile(file({ versions: [version({ rows: huge })] })))).toEqual(['tooManyRows']);
    const r = readRefTableFile(file({ versions: [version({ rows: [['A', 1, null, null], 'oops', ['A']] })] }));
    expect(codes(r)).toEqual(['rowNotList', 'rowLength']);
    expect(errorsOf(r).map((e) => e.position.row)).toEqual([2, 3]);
  });
  it('checks every cell against the type of its column and gives the position', () => {
    const r = readRefTableFile(file({ versions: [version({ rows: [['A', 'x', '2026-02-01', true], ['A', 1, '2026-13-01', 'yes'], [5, 1, null, null]] })] }));
    expect(codes(r)).toEqual(['cellInvalid', 'cellInvalid', 'cellInvalid', 'cellInvalid']);
    expect(errorsOf(r).map((e) => [e.position.row, e.position.column])).toEqual([[1, 'Limit'], [2, 'From'], [2, 'On'], [3, 'Grade']]);
  });
  it('lists errors of the checks in the order of the spec', () => {
    const r = readRefTableFile(file({ name: '', versions: [version({ validFrom: 'x', columns: [{ name: 'A', type: 'text' }], rows: [[1]] })] }));
    expect(codes(r)).toEqual(['nameMissing', 'dateInvalid', 'cellInvalid']);
  });
  it('returns at most 20 errors and counts all of them', () => {
    const rows = Array.from({ length: 30 }, () => ['A', 'bad', null, null]);
    const r = readRefTableFile(file({ versions: [version({ rows })] }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors).toHaveLength(20);
      expect(r.errorCount).toBe(30);
    }
  });
  it('refuses the keys __proto__, constructor and prototype anywhere, with the path', () => {
    for (const key of ['__proto__', 'constructor', 'prototype']) {
      const text = file().replace('"description"', `"${key}": {}, "description"`);
      const r = readRefTableFile(text);
      expect(codes(r)).toEqual(['refusedKey']);
      expect(errorsOf(r)[0]!.params).toEqual({ key });
    }
    const deep = readRefTableFile(file().replace('"validFrom"', '"extra": {"constructor": 1}, "validFrom"'));
    expect(errorsOf(deep)[0]!.position.path).toBe('versions[1].extra');
    // The Phase 5 export never writes such a key, and a cell that is the text "constructor" is only text.
    expect(readRefTableFile(file({ versions: [version({ rows: [['constructor', 1, null, null]] })] })).ok).toBe(true);
  });
});

describe('readRefTableFile: warnings', () => {
  it('warns about two versions whose days overlap, a published version, and a link in the file, and still reads', () => {
    const r = readRefTableFile(
      file({
        link: { tableId: 'x' },
        versions: [version({ status: 'published', validTo: '2026-06-30' }), version({ validFrom: '2026-06-30', validTo: null }), version({ validFrom: '2027-01-01' })],
      }),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.warnings.map((w) => w.code).sort()).toEqual(['linkNotImported', 'publishedBecomesDraft', 'versionsOverlap', 'versionsOverlap']);
    expect(r.table.versions).toHaveLength(3);
  });
});

describe('readRefTableFile: the file that exportRefTable writes', () => {
  it('reads back the same name, description, columns, rows and dates', () => {
    const table: ExportableTable = {
      name: 'Ngày nghỉ "lễ"',
      description: 'Dòng 1\nDòng 2',
      versions: [
        { versionNo: 1, validFrom: '2026-01-01', validTo: '2026-06-30', status: 'published', columns: [{ name: 'a,b', type: 'text' }, { name: 'n', type: 'number' }], rows: [['x"y\nz', 1e21], [null, -0.5]] },
        { versionNo: 2, validFrom: '2026-07-01', validTo: null, status: 'draft', columns: [{ name: 'd', type: 'date' }, { name: 'b', type: 'boolean' }], rows: [['2026-07-01', false]] },
      ],
    };
    const out = exportRefTable(table);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const r = readRefTableFile(out.text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.table.name).toBe(table.name);
    expect(r.table.description).toBe(table.description);
    expect(r.table.versions.map((v) => ({ validFrom: v.validFrom, validTo: v.validTo, columns: v.columns, rows: v.rows }))).toEqual(
      table.versions.map((v) => ({ validFrom: v.validFrom, validTo: v.validTo, columns: v.columns, rows: v.rows })),
    );
    expect(r.warnings.map((w) => w.code)).toEqual(['publishedBecomesDraft']);
  });
});

describe('readRefTableFile: where a broken file fails', () => {
  it('gives the line of the failure in a long file', () => {
    const text = `${file().slice(0, -2)}\n\n\n,,, }`;
    const r = readRefTableFile(text);
    expect(codes(r)).toEqual(['notJson']);
    expect(errorsOf(r)[0]!.position.line).toBeGreaterThanOrEqual(1);
  });
});
