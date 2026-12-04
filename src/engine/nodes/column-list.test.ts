import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createNodeRunner } from '../runner/node-runner';
import type { Column, SqlRunner, TableData } from '../types';
import { runNode } from './test-helpers';
import { runFlow } from '../run';
import { columnListNode } from './column-list';
import { FLOW_SCHEMA_VERSION } from '../flow/types';

let runner: SqlRunner;
beforeAll(async () => {
  runner = await createNodeRunner();
});
afterAll(async () => {
  await runner.close();
});

const table = (names: string[], rows: TableData['rows'] = []): TableData => ({ columns: names.map((name): Column => ({ name, type: 'text' })), rows });
const list = (data: TableData) => runNode(runner, 'column_list', { settings: {}, inputs: { in: data } });

describe('List columns node', () => {
  it('gives one row for each input column, in order, with Position from 1', async () => {
    const out = await list(table(['Id', 'Dept', 'Hours'], [['1', 'A', 'x']]));
    expect(out.columns.map((c) => c.name)).toEqual(['Position', 'Column name']);
    expect(out.rows).toEqual([[1, 'Id'], [2, 'Dept'], [3, 'Hours']]);
  });

  it('reads the schema, not the rows: an input with no rows still lists its columns', async () => {
    expect((await list(table(['A', 'B']))).rows).toEqual([[1, 'A'], [2, 'B']]);
  });

  it('keeps names with quotes, commas, brackets, accents, Vietnamese marks and only spaces exactly', async () => {
    const names = ['He said "hi"', "O'Brien", 'a,b', '[OT hours]', 'Café', 'Họ và tên', 'Số giờ làm thêm', '   ', '100%', 'a;b--c'];
    const out = await list(table(names));
    expect(out.rows.map((r) => r[1])).toEqual(names);
    expect(out.rows.map((r) => r[0])).toEqual(names.map((_, i) => i + 1));
  });

  it('keeps two names that differ only by case as two rows (a table cannot hold them, so the SQL is run on its own)', async () => {
    const names = ['Hours', 'hours', 'HOURS'];
    const out = columnListNode.compile({ inputs: { in: { relation: 'unused', columns: names.map((name): Column => ({ name, type: 'text' })) } } } as never) as Record<string, { sql: string }>;
    const result = await runner.query(out.out!.sql);
    expect(result.rows.map((r) => r[1])).toEqual(names);
  });

  it('works for an input with one column and for one with 100 columns', async () => {
    expect((await list(table(['Only']))).rows).toEqual([[1, 'Only']]);
    const names = Array.from({ length: 100 }, (_, i) => `Col ${i + 1}`);
    const out = await list(table(names));
    expect(out.rows.length).toBe(100);
    expect(out.rows[99]).toEqual([100, 'Col 100']);
  });

  it('with no input connected, says what to do', async () => {
    await expect(
      runFlow(runner, {
        flow: { schemaVersion: FLOW_SCHEMA_VERSION, nodes: [{ id: 'l', type: 'column_list', settings: {} }], edges: [] },
        effectiveDate: '2026-09-30',
        inputs: {},
        refTables: {},
      }),
    ).rejects.toThrow(/List columns|connect|input/i);
  });
});
