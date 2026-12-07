import { describe, expect, it } from 'vitest';
import type { FlowNode, NodeType } from '../flow/types';
import { defaultRegistry } from '../nodes/registry';
import { EngineError } from '../types';
import { SETTINGS_CHECKS } from './settings-checks';

const registry = defaultRegistry;
const table = { relation: 't', columns: [{ name: 'A', type: 'text' }, { name: 'B', type: 'number' }], rowCount: 0 };

async function realMessage(type: NodeType, settings: Record<string, unknown>): Promise<string | undefined> {
  const node: FlowNode = { id: 's', type, settings };
  const ctx = {
    node,
    inputs: { in: table, in1: table, in2: table, left: table, right: table },
    inputTables: {},
    refTables: {},
    effectiveDate: '2026-01-01',
    parameters: {},
    query: async () => ({ columns: [], rows: [] }),
    stopChecks: false,
    warn: () => {},
  };
  try {
    await registry[type]!.compile(ctx as never);
    return undefined;
  } catch (e) {
    return e instanceof EngineError ? e.message : `other: ${String(e)}`;
  }
}

function mine(type: NodeType, settings: Record<string, unknown>): string | undefined {
  const check = SETTINGS_CHECKS[type];
  if (typeof check !== 'function') throw new Error(`${type} has no check`);
  return check(settings, { id: 's', type, settings })?.message;
}

type Case = [NodeType, Record<string, unknown>];
// Settings that the module refuses before it reads a table.
const BAD: Case[] = [
  ['column_mapping', {}],
  ['column_mapping', { columns: [5] }],
  ['column_mapping', { columns: [{}] }],
  ['column_mapping', { columns: [{ source: 'A' }, { source: 'A' }] }],
  ['column_mapping', { columns: [{ source: 'A', keep: 'yes' }] }],
  ['column_mapping', { columns: [{ source: 'A', name: ' ' }] }],
  ['column_mapping', { columns: [{ source: 'A', type: 'money' }] }],
  ['group_by', {}],
  ['group_by', { groupBy: 'A' }],
  ['group_by', { groupBy: ['A', 'A'] }],
  ['group_by', { groupBy: ['A'], aggregations: 'x' }],
  ['group_by', { groupBy: ['A'], aggregations: [1] }],
  ['group_by', { groupBy: ['A'], aggregations: [{ fn: 'median', column: 'B' }] }],
  ['group_by', { groupBy: ['A'], aggregations: [{ fn: 'sum' }] }],
  ['group_by', { groupBy: ['A'], aggregations: [{ fn: 'sum', column: '' }] }],
  ['group_by', { groupBy: ['A'], aggregations: [{ fn: 'sum', column: 'B', as: '' }] }],
  ['lookup_join', {}],
  ['lookup_join', { source: { kind: 'reference' } }],
  ['lookup_join', { source: { kind: 'node' }, keys: [] }],
  ['lookup_join', { source: { kind: 'node' }, keys: [{ left: 'A' }] }],
  ['lookup_join', { source: { kind: 'node' }, keys: [{ left: 'A', right: 'A' }], bring: [] }],
  ['lookup_join', { source: { kind: 'node' }, keys: [{ left: 'A', right: 'A' }], bring: [{}] }],
  ['lookup_join', { source: { kind: 'node' }, keys: [{ left: 'A', right: 'A' }], bring: [{ column: 'B', as: '' }] }],
  ['lookup_join', { source: { kind: 'node' }, keys: [{ left: 'A', right: 'A' }], bring: [{ column: 'B' }], onNoMatch: 'stop' }],
  ['pivot', {}],
  ['pivot', { aggregation: 'sum', columnSource: 'A' }],
  ['pivot', { aggregation: 'sum', value: 'B' }],
  ['pivot', { aggregation: 'count', columnSource: 'A', rowKeys: 'A' }],
  ['pivot', { aggregation: 'count', columnSource: 'A', columns: 'x' }],
  ['pivot', { aggregation: 'count', columnSource: 'A', columns: { from: 'sky' } }],
  ['pivot', { aggregation: 'count', columnSource: 'A', columns: { from: 'reference', table: 'T' } }],
  ['pivot', { aggregation: 'count', columnSource: 'A', fill: 'x' }],
  ['pivot', { aggregation: 'count', columnSource: 'A', nameCase: 'title' }],
  ['pivot', { aggregation: 'count', columnSource: 'A', namePrefix: 5 }],
  ['unpivot', {}],
  ['unpivot', { unpivot: [] , nameColumn: 'N', valueColumn: 'V' }],
  ['unpivot', { unpivot: ['A'], keep: ['A'], nameColumn: 'N', valueColumn: 'V' }],
  ['unpivot', { unpivot: ['A'], valueColumn: 'V' }],
  ['unpivot', { unpivot: ['A'], nameColumn: 'N', valueColumn: ' ' }],
  ['unpivot', { unpivot: ['A'], nameColumn: 'N', valueColumn: 'V', skipBlank: 'yes' }],
  ['append', { match: 'both' }],
  ['reference_table', {}],
  ['reference_table', { table: '  ' }],
  ['filter', {}],
  ['filter', { condition: 5 }],
  ['filter', { condition: '[A] >' }],
  ['filter', { condition: 'IF([A]' }],
  ['formula_column', {}],
  ['formula_column', { name: '' , expression: '1' }],
  ['formula_column', { name: 'C' }],
  ['formula_column', { name: 'C', expression: '1 +' }],
];
// Settings that pass the checks that need no data.
const GOOD: Case[] = [
  ['column_mapping', { columns: [{ source: 'A', keep: true, name: 'X', type: 'text' }] }],
  ['group_by', { groupBy: ['A'], aggregations: [{ fn: 'sum', column: 'B', as: 'T' }, { fn: 'count' }] }],
  ['group_by', { aggregations: [{ fn: 'count' }] }],
  ['lookup_join', { source: { kind: 'reference', table: 'Limits' }, keys: [{ left: 'A', right: 'A' }], bring: [{ column: 'B', as: 'C' }], onNoMatch: 'drop' }],
  ['pivot', { aggregation: 'sum', value: 'B', columnSource: 'A', rowKeys: ['A'], fill: 0, nameCase: 'upper', columns: { from: 'reference', table: 'T', column: 'X' } }],
  ['pivot', { aggregation: 'count', columnSource: 'A' }],
  ['unpivot', { unpivot: ['A', 'B'], keep: ['C'], nameColumn: 'N', valueColumn: 'V', skipBlank: true }],
  ['append', {}],
  ['append', { match: 'position' }],
  ['reference_table', { table: 'Limits' }],
  ['filter', { condition: 'AND([A] = "x", [B] > 1)' }],
  ['formula_column', { name: 'C', expression: 'IF([B] > 1, "a", "b")' }],
  ['input_file', { key: 'timesheet' }],
];

describe('the checks written again in flow-io say what the real modules say', () => {
  it.each(BAD)('%s %j', async (type, settings) => {
    const expected = await realMessage(type, settings);
    expect(expected).toBeDefined();
    expect(expected).not.toMatch(/^other:/);
    expect(mine(type, settings)).toBe(expected);
  });

  it.each(GOOD)('%s %j has no problem that needs no data', (type, settings) => {
    expect(mine(type, settings)).toBeUndefined();
  });
});

describe('input_file', () => {
  it('uses the input settings parse of the engine', () => {
    expect(mine('input_file', {})).toMatch(/Input step "s": "key"/);
    expect(mine('input_file', { key: 'k', headerRow: 0 })).toMatch(/Input step "s"/);
  });
});
