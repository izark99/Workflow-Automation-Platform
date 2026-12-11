import { describe, expect, it } from 'vitest';
import { exportRefTable } from '../../engine/reftable-io';
import { LocalStore, MemoryAdapter } from '../../store/local-store';
import { seedSnapshot } from '../../store/seed';
import type { DataStore } from '../../store/types';
import { TABLE_ERROR_LIMIT, importStateOf, importTable, limitErrors, nameFromFile, nameProblem, readTableFile, summarizeTable, uniqueName } from './import-table-logic';

const NOW = new Date('2026-12-11T08:00:00.000Z');
const admin = () => new LocalStore({ adapter: new MemoryAdapter(), seed: seedSnapshot, now: () => NOW });
const asUser = () => new LocalStore({ adapter: new MemoryAdapter(), seed: () => ({ ...seedSnapshot(), currentUserId: 'user-lan' }), now: () => NOW });

const source = {
  name: 'Limits',
  description: 'Per grade',
  versions: [
    { versionNo: 1, validFrom: '2026-01-01', validTo: '2026-06-30', status: 'published' as const, columns: [{ name: 'Grade', type: 'text' as const }, { name: 'Cap', type: 'number' as const }], rows: [['A', 30], ['B', null]] },
    { versionNo: 2, validFrom: '2026-07-01', validTo: null, status: 'published' as const, columns: [{ name: 'Grade', type: 'text' as const }, { name: 'Cap', type: 'number' as const }, { name: 'On', type: 'boolean' as const }], rows: [['A', 40, true]] },
    { versionNo: 3, validFrom: '2026-09-01', validTo: null, status: 'draft' as const, columns: [{ name: 'Grade', type: 'text' as const }], rows: [['Z']] },
  ],
};
const fileText = (): string => {
  const out = exportRefTable(source);
  if (!out.ok) throw new Error('too large');
  return out.text;
};

describe('names', () => {
  it('suggests the file name without its extensions, cut to 100 characters', () => {
    expect(nameFromFile('Limits.reftable.json')).toBe('Limits');
    expect(nameFromFile('Bảng giới hạn.REFTABLE.JSON')).toBe('Bảng giới hạn');
    expect(nameFromFile('x.json')).toBe('x');
    expect(Array.from(nameFromFile(`${'a'.repeat(150)}.reftable.json`))).toHaveLength(100);
  });
  it('changes a taken name to name (2), (3) and so on, without regard to case, within 100 characters', () => {
    expect(uniqueName('Limits', [])).toBe('Limits');
    expect(uniqueName('Limits', ['limits'])).toBe('Limits (2)');
    expect(uniqueName('Limits', ['Limits', 'LIMITS (2)'])).toBe('Limits (3)');
    const long = 'x'.repeat(100);
    const out = uniqueName(long, [long]);
    expect(Array.from(out).length).toBeLessThanOrEqual(100);
    expect(out.endsWith(' (2)')).toBe(true);
    expect(uniqueName('', [])).toBe(' (2)'.trim());
  });
  it('checks the name that the admin types against the existing tables', () => {
    expect(nameProblem('  ', [])).toBe('empty');
    expect(nameProblem('x'.repeat(101), [])).toBe('tooLong');
    expect(nameProblem('limits', ['Limits'])).toBe('taken');
    expect(nameProblem(' Limits 2 ', ['Limits'])).toBeNull();
  });
});

describe('the state of the dialog', () => {
  it('is empty before a file, has errors for a bad file, and is valid with a summary and warnings for a good one', () => {
    expect(importStateOf(null)).toEqual({ kind: 'empty' });
    const bad = importStateOf('{ nope');
    expect(bad.kind).toBe('errors');
    const good = importStateOf(fileText());
    expect(good.kind).toBe('valid');
    if (good.kind !== 'valid') return;
    expect(good.summary.versions.map((v) => [v.place, v.rows, v.columns])).toEqual([[1, 2, 2], [2, 1, 3], [3, 1, 1]]);
    expect(good.summary.rows).toBe(4);
    expect(good.warnings.map((w) => w.code).sort()).toEqual(['publishedBecomesDraft', 'publishedBecomesDraft', 'versionsOverlap']);
    expect(summarizeTable(good.table).name).toBe('Limits');
  });
  it('refuses a chosen file above 40 MB without reading it', async () => {
    let read = false;
    const state = await readTableFile({ name: 'big.reftable.json', size: 41 * 1024 * 1024, text: async () => ((read = true), '') });
    expect(read).toBe(false);
    expect(state.kind === 'errors' && state.errors[0]!.code).toBe('tooLarge');
  });
  it('lists 20 errors and counts the rest, also when the reader kept fewer than it counted', () => {
    const e = Array.from({ length: 20 }, () => ({ code: 'cellInvalid' as const, position: {}, params: {} }));
    expect(limitErrors(e, 57)).toEqual({ shown: e, more: 37 });
    expect(limitErrors(e.slice(0, 3))).toEqual({ shown: e.slice(0, 3), more: 0 });
    expect(TABLE_ERROR_LIMIT).toBe(20);
  });
});

describe('importTable on LocalStore', () => {
  const read = () => {
    const s = importStateOf(fileText());
    if (s.kind !== 'valid') throw new Error('not valid');
    return s.table;
  };

  it('makes a new table with every version as a draft, the dates and the rows of the file, numbered from 1', async () => {
    const store = admin();
    const out = await importTable(store, { name: 'Limits imported', table: read() });
    expect(out.ok).toBe(true);
    const made = (await store.listRefTables()).find((t) => t.name === 'Limits imported')!;
    expect(made.description).toBe('Per grade');
    expect(made.versions.map((v) => [v.versionNo, v.status, v.validFrom, v.validTo])).toEqual([
      [1, 'draft', '2026-01-01', '2026-06-30'],
      [2, 'draft', '2026-07-01', null],
      [3, 'draft', '2026-09-01', null],
    ]);
    expect(made.versions.map((v) => v.rows)).toEqual(source.versions.map((v) => v.rows));
    expect(made.versions.map((v) => v.columns)).toEqual(source.versions.map((v) => v.columns));
    expect(made.link ?? null).toBeNull();
  });
  it('lets drafts overlap, as the file may hold', async () => {
    const store = admin();
    const text = fileText().replace('"validFrom": "2026-09-01"', '"validFrom": "2026-03-01"');
    const s = importStateOf(text);
    if (s.kind !== 'valid') throw new Error('not valid');
    expect((await importTable(store, { name: 'Overlap', table: s.table })).ok).toBe(true);
  });
  it('refuses a taken name at the store and makes nothing', async () => {
    const store = admin();
    const before = (await store.listRefTables()).length;
    const out = await importTable(store, { name: 'ot limits', table: read() });
    expect(out).toMatchObject({ ok: false, stage: 'create', made: null });
    expect((await store.listRefTables()).length).toBe(before);
  });
  it('is refused for a user: the store refuses the call and makes nothing', async () => {
    const store = asUser();
    const out = await importTable(store, { name: 'By a user', table: read() });
    expect(out).toMatchObject({ ok: false, stage: 'create', made: null });
    expect((await store.listRefTables()).some((t) => t.name === 'By a user')).toBe(false);
  });

  it('says what was made and what was not when a call fails after the table was made, and leaves the table', async () => {
    const real = admin();
    let saves = 0;
    const flaky = new Proxy(real, {
      get(target, prop, receiver) {
        if (prop === 'saveRefTableVersion') {
          return async (...args: Parameters<DataStore['saveRefTableVersion']>) => {
            if (++saves === 2) throw new Error('the database went away');
            return target.saveRefTableVersion(...args);
          };
        }
        const v = Reflect.get(target, prop, receiver);
        return typeof v === 'function' ? v.bind(target) : v;
      },
    }) as DataStore;
    const out = await importTable(flaky, { name: 'Half made', table: read() });
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.stage).toBe('versions');
    expect(out.made).toMatchObject({ name: 'Half made', versionsDone: 1, versionsTotal: 3 });
    expect((out.error as Error).message).toMatch(/went away/);
    const left = (await real.listRefTables()).find((t) => t.name === 'Half made')!;
    expect(left.versions.length).toBeGreaterThanOrEqual(1);
    expect(left.versions.every((v) => v.status === 'draft')).toBe(true);
  });
});
