import { describe, expect, it } from 'vitest';
import { resolveEdgeHandles, validateFlow } from './validate';
import { NODE_PORTS } from './types';
import type { FlowDefinition } from './types';

// T10.5b: the ports of the Output step, the old handle `in`, and the checks of SPEC 17.2 item 6 that need only the definition.
const nodes = [
  { id: 'a', type: 'input_file', settings: {} },
  { id: 'f', type: 'filter', settings: { condition: '[x] > 1' } },
  { id: 'o', type: 'output', settings: {} },
];
const flow = (settings: Record<string, unknown>, edges: object[], version = 6, extra: object[] = []) => ({
  schemaVersion: version,
  nodes: [...nodes.slice(0, 2), { id: 'o', type: 'output', settings }, ...extra],
  edges: [{ source: 'a', target: 'f' }, ...edges],
});
const card = (name: string, source: string) => ({ source, name });
const texts = (r: ReturnType<typeof validateFlow>): string[] => (r.ok ? [] : r.errors.map((e) => e.message));

describe('the ports of the Output step', () => {
  it('takes inputs in1, in2, ... with at least one', () => {
    expect(NODE_PORTS.output.inputs).toEqual({ kind: 'variadic', min: 1 });
  });
  it('an edge with no handle and an edge on the old handle "in" are in1, and the definition is not changed', () => {
    const legacy = flow({ file: 'R', format: 'xlsx', sheet: 'Rows' }, [{ source: 'f', target: 'o' }], 5);
    expect(validateFlow(legacy).ok).toBe(true);
    const named = flow({ file: 'R', format: 'xlsx', sheet: 'Rows' }, [{ source: 'f', target: 'o', targetHandle: 'in' }], 5);
    const text = JSON.stringify(named);
    expect(validateFlow(named).ok).toBe(true);
    expect(JSON.stringify(named)).toBe(text);
    for (const f of [legacy, named]) expect(resolveEdgeHandles(f as unknown as FlowDefinition).filter((e) => e.target === 'o').map((e) => e.targetHandle)).toEqual(['in1']);
  });
  it('the handles "in" and "in1" of one step are one connection, not two', () => {
    const r = validateFlow(flow({ file: 'R', format: 'xlsx', sheet: 'Rows' }, [{ source: 'f', target: 'o', targetHandle: 'in' }, { source: 'a', target: 'o', targetHandle: 'in1' }], 5));
    expect(texts(r).join(' ')).toContain('has 2 connections');
  });
  it('an Output step with no connection says so', () => {
    expect(texts(validateFlow(flow({ file: 'R', format: 'xlsx', sheet: 'Rows' }, [], 5))).join(' ')).toContain('needs at least 1 connected input');
  });
  it('the other steps still refuse the handle "in" when they have none', () => {
    expect(validateFlow({ schemaVersion: 5, nodes: [{ id: 'a', type: 'input_file', settings: {} }, { id: 'p', type: 'append', settings: {} }], edges: [{ source: 'a', target: 'p', targetHandle: 'in' }] }).ok).toBe(false);
  });
});

describe('the sheets of an Output step and its connections', () => {
  const two = [{ source: 'f', sourceHandle: 'match', target: 'o', targetHandle: 'in1' }, { source: 'f', sourceHandle: 'nomatch', target: 'o', targetHandle: 'in2' }];
  const settings = { file: 'R', format: 'xlsx', sheets: [card('Match', 'f:match'), card('Rest', 'f:nomatch')] };
  it('one card for each connection, in the order of the handles, is valid', () => {
    expect(validateFlow(flow(settings, two)).ok).toBe(true);
  });
  it('a connection with no card names the connection', () => {
    const r = texts(validateFlow(flow({ ...settings, sheets: [card('Match', 'f:match')] }, two)));
    expect(r.join(' ')).toMatch(/connection from "f" \(nomatch\)[^.]*no sheet/);
  });
  it('a card with no connection names the sheet', () => {
    const r = texts(validateFlow(flow(settings, [two[0]!])));
    expect(r.join(' ')).toContain('Sheet 2 ("Rest")');
    expect(r.join(' ')).toContain('no connection');
  });
  it('a card whose source is not the connection in its place names the sheet and both', () => {
    const r = texts(validateFlow(flow({ ...settings, sheets: [card('Match', 'f:nomatch'), card('Rest', 'f:match')] }, two)));
    expect(r.join(' ')).toContain('Sheet 1 ("Match")');
    expect(r.join(' ')).toContain('f:nomatch');
    expect(r.join(' ')).toContain('f:match');
  });
  it('a source that is not a step output names the sheet', () => {
    const r = texts(validateFlow(flow({ ...settings, sheets: [card('Match', 'nope:out'), card('Rest', 'f:nomatch')] }, two)));
    expect(r.join(' ')).toMatch(/Sheet 1 \("Match"\)[^.]*"nope:out"[^.]*does not exist/);
  });
  it('a source with no step output name is refused too', () => {
    const r = texts(validateFlow(flow({ ...settings, sheets: [card('Match', 'f:zzz'), card('Rest', 'f:nomatch')] }, two)));
    expect(r.join(' ')).toContain('does not exist');
  });
  it('a card with no source says to choose one', () => {
    const r = texts(validateFlow(flow({ ...settings, sheets: [card('Match', ''), card('Rest', 'f:nomatch')] }, two)));
    expect(r.join(' ')).toMatch(/Sheet 1 \("Match"\)[^.]*no source/);
  });
  it('a second connection with the format csv is refused', () => {
    const r = texts(validateFlow(flow({ file: 'R', format: 'csv' }, two)));
    expect(r.join(' ')).toMatch(/csv[^.]*one table/);
  });
  it('more than 20 sheets is refused with the count', () => {
    const many = Array.from({ length: 21 }, (_, i) => ({ source: 'f', sourceHandle: 'match', target: 'o', targetHandle: `in${i + 1}` }));
    const r = texts(validateFlow(flow({ file: 'R', format: 'xlsx', sheets: many.map((_, i) => card(`S${i}`, 'f:match')) }, many)));
    expect(r.join(' ')).toContain('21 sheets');
  });
  it('a sheet that fails its own rules is reported on the step', () => {
    const r = texts(validateFlow(flow({ ...settings, sheets: [card('Bad:name', 'f:match'), card('Rest', 'f:nomatch')] }, two)));
    expect(r.join(' ')).toContain('Sheet 1');
  });
  it('a loop through a source is the loop error', () => {
    const r = validateFlow({ schemaVersion: 6, nodes: [{ id: 'a', type: 'input_file', settings: {} }, { id: 'p', type: 'append', settings: {} }, { id: 'o', type: 'output', settings: { file: 'R', format: 'xlsx', sheets: [card('One', 'p:out')] } }], edges: [{ source: 'a', target: 'p', targetHandle: 'in1' }, { source: 'p', target: 'o', targetHandle: 'in1' }, { source: 'p', target: 'p', targetHandle: 'in2' }] });
    expect(texts(r).join(' ')).toContain('loop');
  });
});
