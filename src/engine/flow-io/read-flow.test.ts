import { describe, expect, it } from 'vitest';
import { NODE_TYPES } from '../flow/types';
import type { FlowDefinition, FlowNode } from '../flow/types';
import { sqlNode } from '../nodes/sql-node';
import { EngineError } from '../types';
import { MAX_STEPS, readFlowText, SQL_WARNING } from './read';
import { SETTINGS_CHECKS } from './settings-checks';

const ctx = { refTableNames: [] as string[] };
const node = (id: string, type: FlowNode['type'], settings: Record<string, unknown> = {}, extra: Partial<FlowNode> = {}): FlowNode => ({
  id,
  type,
  settings,
  position: { x: 0, y: 0 },
  ...extra,
});
const input = (id = 'in') => node(id, 'input_file', { key: 'k' });
const flow = (nodes: FlowNode[], edges: FlowDefinition['edges'] = [], extra: Record<string, unknown> = {}) =>
  JSON.stringify({ schemaVersion: 7, name: 'Test flow', nodes, edges, ...extra });
const edge = (source: string, target: string) => ({ source, target });

function errorsOf(text: string) {
  const r = readFlowText(text, ctx);
  if (r.ok) throw new Error('expected errors');
  return r.errors;
}

describe('readFlowText: the result', () => {
  it('returns the definition, the name and no warnings for a valid flow', () => {
    const r = readFlowText(flow([input(), node('s', 'sort', { keys: [{ column: 'A' }] })], [edge('in', 's')]), ctx);
    expect(r).toMatchObject({ ok: true, name: 'Test flow', warnings: [] });
    if (r.ok) expect(r.definition.nodes).toHaveLength(2);
  });
  it('reads a flow from a fenced AI answer', () => {
    const text = `Here you go:\n\`\`\`json\n${flow([input()])}\n\`\`\`\nDone.`;
    expect(readFlowText(text, ctx).ok).toBe(true);
  });
  it('gives an empty name when the file has none', () => {
    const r = readFlowText(JSON.stringify({ schemaVersion: 1, nodes: [], edges: [] }), ctx);
    expect(r).toMatchObject({ ok: true, name: '' });
  });
  it('returns the finding errors with their line and column', () => {
    const e = errorsOf('{"schemaVersion": 1,\n "nodes": [,]}');
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ line: 2 });
  });
  it('refuses a newer schemaVersion and says which versions are read', () => {
    const e = errorsOf(JSON.stringify({ schemaVersion: 99, nodes: [], edges: [] }));
    expect(e[0]!.message).toMatch(/schemaVersion 99/);
  });
});

describe('readFlowText: positions', () => {
  it('keeps a position and arranges a step that has none, left to right', () => {
    const text = flow([input('a'), node('b', 'sort', { keys: [] }, { position: undefined }), node('c', 'sort', {}, { position: { x: 5, y: 6 } })], [edge('a', 'b'), edge('a', 'c')]);
    const r = readFlowText(text, ctx);
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    const by = Object.fromEntries(r.definition.nodes.map((n) => [n.id, n.position]));
    expect(by.c).toEqual({ x: 5, y: 6 });
    expect(by.a).toEqual({ x: 0, y: 0 });
    expect(by.b!.x).toBeGreaterThan(by.a!.x);
  });
  it('does not change a flow that has every position', () => {
    const def = { schemaVersion: 7, name: 'T', nodes: [input()], edges: [] };
    const r = readFlowText(JSON.stringify(def), ctx);
    expect(r.ok && r.definition).toEqual(def);
  });
});

describe('readFlowText: the limit of steps', () => {
  it('accepts 300 steps and refuses 301 with the limit in the message', () => {
    const many = (n: number) => flow(Array.from({ length: n }, (_, i) => input(`n${i}`)));
    expect(MAX_STEPS).toBe(300);
    expect(readFlowText(many(300), ctx).ok).toBe(true);
    const e = errorsOf(many(301));
    expect(e).toHaveLength(1);
    expect(e[0]!.message).toMatch(/300/);
  });
});

describe('readFlowText: errors of the flow (validateFlow)', () => {
  it('names the step by id and label', () => {
    const e = errorsOf(flow([node('s', 'sort', { keys: [] }, { label: 'Sort the rows' })]));
    expect(e[0]).toMatchObject({ step: { id: 's', label: 'Sort the rows' } });
    expect(e[0]!.message).toMatch(/input/i);
  });
  it('uses the id as the label when the step has none', () => {
    const e = errorsOf(flow([node('s', 'sort', { keys: [] })]));
    expect(e[0]!.step).toEqual({ id: 's', label: 's' });
  });
  it('returns every error, in the order of the steps, flow-level errors first', () => {
    const text = flow([
      input('a'),
      node('t1', 'top_n', { n: 'x' }, { label: 'First' }),
      node('t2', 'sort', { keys: 5 }, { label: 'Second' }),
    ], [edge('a', 't1'), edge('a', 't2'), edge('ghost', 't2')]);
    const e = errorsOf(text);
    const ids = e.map((x) => x.step?.id);
    expect(ids.filter(Boolean).length).toBe(e.length - ids.filter((i) => i === undefined).length);
    const order = ids.filter((i): i is string => i !== undefined);
    expect([...order].sort((x, y) => ['a', 't1', 't2'].indexOf(x) - ['a', 't1', 't2'].indexOf(y))).toEqual(order);
    expect(e.length).toBeGreaterThanOrEqual(3);
  });
});

describe('readFlowText: settings that need no data', () => {
  const bad: [string, FlowNode['type'], Record<string, unknown>, RegExp][] = [
    ['check', 'check', { rules: 'x' }, /Check step "s"/],
    ['clean_text', 'clean_text', { columns: 5 }, /Clean text step "s"/],
    ['compare', 'compare', { keys: 5 }, /Compare step "s"/],
    ['dedupe', 'dedupe', { keep: 'middle' }, /Remove duplicates step "s"/],
    ['split_column', 'split_column', { column: 5 }, /Split column step "s"/],
    ['top_n', 'top_n', { n: 'many' }, /Top N step "s"/],
    ['sort', 'sort', { keys: 'x' }, /Sort step "s"/],
    ['sql', 'sql', { sql: 'DELETE FROM in1' }, /SQL step "s"/],
  ];
  it.each(bad)('%s: reports a bad setting with the step', (_name, type, settings, pattern) => {
    const edges = type === 'compare' ? [{ source: 'in', target: 's', targetHandle: 'new' }, { source: 'in', target: 's', targetHandle: 'old' }] : [edge('in', 's')];
    const e = errorsOf(flow([input(), node('s', type, settings)], edges));
    const mine = e.filter((x) => x.step?.id === 's');
    expect(mine.length).toBeGreaterThan(0);
    expect(mine[0]!.message).toMatch(pattern);
  });
  it('reports a bad Group by and a bad formula with the step, whose checks are written in flow-io', () => {
    const e = errorsOf(
      flow([input(), node('g', 'group_by', {}, { label: 'Totals' }), node('f', 'filter', { condition: '[A] >' })], [edge('in', 'g'), edge('in', 'f')]),
    );
    expect(e.find((x) => x.step?.id === 'g')).toMatchObject({ step: { label: 'Totals' } });
    expect(e.find((x) => x.step?.id === 'g')!.message).toMatch(/Group by step "g"/);
    expect(e.find((x) => x.step?.id === 'f')!.message).toMatch(/character/);
  });
  it('reports an Output step whose sheet names clash', () => {
    const out = (id: string) => node(id, 'output', { file: 'F', format: 'xlsx', sheet: 'Same' });
    const e = errorsOf(flow([input(), out('o1'), out('o2')], [edge('in', 'o1'), edge('in', 'o2')]));
    expect(e.some((x) => x.step?.id === 'o2' && /same name/.test(x.message))).toBe(true);
  });
  it('does not report a setting that takes a parameter', () => {
    const text = flow(
      [input(), node('t', 'top_n', { n: { $param: 'limit' }, order: 'largest', by: { column: 'A' } })],
      [edge('in', 't')],
      { schemaVersion: 7, parameters: [{ key: 'limit', label: 'Limit', type: 'number', required: false, default: 3 }] },
    );
    const r = readFlowText(text, ctx);
    expect(r.ok ? [] : r.errors.filter((x) => x.step?.id === 't')).toEqual([]);
  });
});

describe('the registry of settings checks', () => {
  it('lists every step type, so a new type cannot be forgotten', () => {
    expect(Object.keys(SETTINGS_CHECKS).sort()).toEqual([...NODE_TYPES].sort());
  });
  it('has a check or none for each type', () => {
    for (const t of NODE_TYPES) {
      const entry = SETTINGS_CHECKS[t];
      expect(entry === 'none' || typeof entry === 'function').toBe(true);
    }
  });
  it('List columns has no settings and so no check', () => {
    expect(SETTINGS_CHECKS.column_list).toBe('none');
  });
  it('the SQL check says what the real step says', async () => {
    const check = SETTINGS_CHECKS.sql;
    if (typeof check !== 'function') throw new Error('sql has a check');
    for (const settings of [{}, { sql: '  ' }, { sql: 'DELETE FROM in1' }, { sql: 'SELECT 1; SELECT 2' }]) {
      const n = node('s', 'sql', settings);
      const mine = check(settings, n)?.message;
      const stub = { node: n, inputs: {}, inputTables: {}, refTables: {}, effectiveDate: '2026-01-01', parameters: {}, query: async () => ({ columns: [], rows: [] }), stopChecks: false, warn: () => {} };
      const real = await Promise.resolve(sqlNode.compile(stub as never)).then(() => undefined, (e: unknown) => (e instanceof EngineError ? e.message : String(e)));
      expect(mine).toBe(real);
    }
  });
});

describe('readFlowText: warnings', () => {
  const lookup = (table: string) =>
    node('l', 'lookup_join', { source: { kind: 'reference', table }, keys: [{ left: 'A', right: 'A' }], bring: [{ column: 'B' }] }, { label: 'Get limits' });
  const warnings = (text: string, names: string[]) => {
    const r = readFlowText(text, { refTableNames: names });
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    return r.warnings;
  };

  it('warns about a reference table that is named and missing, with the step', () => {
    const w = warnings(flow([input(), lookup('Limits')], [edge('in', 'l')]), ['Other']);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ step: { id: 'l', label: 'Get limits' } });
    expect(w[0]!.message).toContain('"Limits"');
  });
  it('does not warn when the table exists, and compares the name exactly', () => {
    const text = flow([input(), lookup('Limits')], [edge('in', 'l')]);
    expect(warnings(text, ['Limits'])).toEqual([]);
    expect(warnings(text, ['limits'])).toHaveLength(1);
  });
  it('checks the Pivot and Reference table steps too', () => {
    const text = flow(
      [
        input(),
        node('p', 'pivot', { aggregation: 'count', columnSource: 'A', columns: { from: 'reference', table: 'Codes', column: 'X' } }),
        node('r', 'reference_table', { table: 'Rates' }),
      ],
      [edge('in', 'p')],
    );
    const w = warnings(text, []);
    expect(w.map((x) => x.step?.id)).toEqual(['p', 'r']);
  });
  it('names each SQL step with the fixed line, in the order of the steps', () => {
    const text = flow(
      [input(), node('q1', 'sql', { sql: 'SELECT * FROM in1' }, { label: 'First query' }), node('q2', 'sql', { sql: 'SELECT 1 FROM in1' })],
      [edge('in', 'q1'), edge('in', 'q2')],
    );
    const w = warnings(text, []);
    expect(w).toEqual([
      { step: { id: 'q1', label: 'First query' }, message: SQL_WARNING },
      { step: { id: 'q2', label: 'q2' }, message: SQL_WARNING },
    ]);
    expect(SQL_WARNING).toBe('This step runs a query in your browser on the data of this flow only. Read it before you run the flow.');
  });
});
