import { describe, expect, it } from 'vitest';
import { validateFlow } from '../../../engine/flow/validate';
import type { FlowDefinition } from '../../../engine/flow/types';
import { deleteEdges, connectSteps, resolvedEdges } from '../graph';
import { addSheet, changeSource, hasOldShape, moveSheet, newSheetName, removeSheet, setSheet, sheetCards, syncSheets } from './output-sheets-logic';

// T10.8: the cards from the settings and the connections, and what each operation does to both (SPEC 17.2 items 2 and 3).
const oldDef = (): FlowDefinition => ({
  schemaVersion: 5,
  nodes: [
    { id: 'in', type: 'input_file', label: 'Timesheet', settings: { key: 'k' } },
    { id: 'f', type: 'filter', label: 'Over 8', settings: { condition: '[x] > 8' } },
    { id: 'o', type: 'output', label: 'Report', settings: { file: 'R', format: 'xlsx', sheet: 'Rows', sort: [{ column: 'x', direction: 'asc' }], columns: ['x'], numberLikeText: ['y'], print: { enabled: true } } },
  ],
  edges: [{ source: 'in', target: 'f' }, { source: 'f', sourceHandle: 'match', target: 'o', targetHandle: 'in' }],
});
const ok = (r: ReturnType<typeof addSheet>): FlowDefinition => {
  if (!r.ok) throw new Error(r.reason);
  return r.definition;
};
const into = (def: FlowDefinition) => resolvedEdges(def).filter((e) => e.target === 'o').map((e) => `${e.targetHandle}=${e.source}:${e.sourceHandle}`).sort();
const cardsOf = (def: FlowDefinition) => sheetCards(def, 'o').map((c) => `${c.name}|${c.source}`);
const settingsOf = (def: FlowDefinition) => def.nodes.find((n) => n.id === 'o')!.settings;
const valid = (def: FlowDefinition) => {
  const r = validateFlow(def);
  return r.ok ? [] : r.errors.map((e) => e.message);
};

describe('the cards of the old settings', () => {
  it('is one card with the settings at the top and the source of its connection', () => {
    const [c, ...rest] = sheetCards(oldDef(), 'o');
    expect(rest).toEqual([]);
    expect(c).toMatchObject({ index: 0, source: 'f:match', name: 'Rows', columns: ['x'], numberLikeText: ['y'], connected: true });
    expect(c!.sort).toEqual([{ column: 'x', direction: 'asc' }]);
    expect(hasOldShape(settingsOf(oldDef()))).toBe(true);
  });
  it('has no source for a step that is not connected yet', () => {
    const d = { ...oldDef(), edges: [] };
    expect(sheetCards(d, 'o')[0]).toMatchObject({ source: '', connected: false });
  });
});

describe('add sheet', () => {
  it('moves the old settings into the first card on the first press, then adds a card and its connection', () => {
    const d = ok(addSheet(oldDef(), 'o', 'f:nomatch'));
    const s = settingsOf(d);
    expect(hasOldShape(s)).toBe(false);
    for (const k of ['sheet', 'sort', 'columns', 'numberLikeText', 'print']) expect(k in s, k).toBe(false);
    const cards = sheetCards(d, 'o');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({ name: 'Rows', source: 'f:match', columns: ['x'], numberLikeText: ['y'], print: { enabled: true } });
    expect(cards[1]).toMatchObject({ source: 'f:nomatch', name: 'Over 8' });
    expect(into(d)).toEqual(['in1=f:match', 'in2=f:nomatch']);
    expect(valid(d)).toEqual([]);
  });
  it('names the new sheet by its source step, unique in the workbook, including the sheets of other steps of the file', () => {
    let d = oldDef();
    d = { ...d, nodes: [...d.nodes, { id: 'p', type: 'output', settings: { file: 'R', format: 'xlsx', sheet: 'over 8' } }, { id: 'q', type: 'output', settings: { file: 'Other', format: 'xlsx', sheet: 'Over 8' } }] };
    expect(newSheetName(d, 'o', 'f:nomatch')).toBe('Over 8 (2)');
    expect(newSheetName(d, 'o', 'in:out')).toBe('Timesheet');
  });
  it('refuses an empty source, a loop and more than 20 sheets, with a message', () => {
    const none = addSheet(oldDef(), 'o', '');
    expect(!none.ok && none.reason).toContain('Choose the step');
    let d = oldDef();
    const loop = addSheet({ ...d, nodes: [...d.nodes, { id: 'a', type: 'append', settings: {} }], edges: [...d.edges, { source: 'o', target: 'a', targetHandle: 'in1' }] }, 'o', 'f:match');
    expect(loop.ok).toBe(true); // an Output step has no output: nothing can be downstream of it
    for (let i = 0; i < 19; i++) d = ok(addSheet(d, 'o', 'in:out'));
    expect(sheetCards(d, 'o')).toHaveLength(20);
    const many = addSheet(d, 'o', 'in:out');
    expect(!many.ok && many.reason).toContain('at most 20');
  });
});

describe('remove, move and change the source', () => {
  const three = () => {
    let d = ok(addSheet(oldDef(), 'o', 'f:nomatch'));
    d = ok(addSheet(d, 'o', 'in:out'));
    return d;
  };
  it('three sheets: the default names and connections', () => {
    expect(cardsOf(three())).toEqual(['Rows|f:match', 'Over 8|f:nomatch', 'Timesheet|in:out']);
    expect(valid(three())).toEqual([]);
  });
  it('removes the sheet and its connection, and the sheets after it move up with their connections', () => {
    const d = ok(removeSheet(three(), 'o', 1));
    expect(cardsOf(d)).toEqual(['Rows|f:match', 'Timesheet|in:out']);
    expect(into(d)).toEqual(['in1=f:match', 'in2=in:out']);
    expect(valid(d)).toEqual([]);
  });
  it('keeps at least one sheet', () => {
    const d = ok(removeSheet(ok(removeSheet(three(), 'o', 2)), 'o', 1));
    const r = removeSheet(d, 'o', 0);
    expect(!r.ok && r.reason).toContain('at least one sheet');
  });
  it('moves a sheet up or down with its connection, and does nothing at the ends', () => {
    const d = ok(moveSheet(three(), 'o', 2, 'up'));
    expect(cardsOf(d)).toEqual(['Rows|f:match', 'Timesheet|in:out', 'Over 8|f:nomatch']);
    expect(into(d)).toEqual(['in1=f:match', 'in2=in:out', 'in3=f:nomatch']);
    expect(valid(d)).toEqual([]);
    expect(ok(moveSheet(d, 'o', 0, 'up'))).toBe(d);
    expect(ok(moveSheet(d, 'o', 2, 'down'))).toBe(d);
    expect(cardsOf(ok(moveSheet(d, 'o', 0, 'down')))).toEqual(['Timesheet|in:out', 'Rows|f:match', 'Over 8|f:nomatch']);
  });
  it('changes the source: the connection moves, the name and the other settings stay', () => {
    const d = ok(changeSource(three(), 'o', 0, 'in:out'));
    expect(cardsOf(d)[0]).toBe('Rows|in:out');
    expect(sheetCards(d, 'o')[0]).toMatchObject({ columns: ['x'], numberLikeText: ['y'] });
    expect(into(d)).toEqual(['in1=in:out', 'in2=f:nomatch', 'in3=in:out']);
  });
  it('a card with no source has no connection and is reported by the checks', () => {
    const d = ok(changeSource(three(), 'o', 1, ''));
    expect(sheetCards(d, 'o')[1]).toMatchObject({ source: '', connected: false });
    expect(valid(d).join(' ')).toMatch(/Sheet 2 \("Over 8"\)[^.]*no source/);
  });
});

describe('setSheet', () => {
  it('sets the name, sort, columns and print of a card, or of the old settings', () => {
    const d = ok(addSheet(oldDef(), 'o', 'f:nomatch'));
    const e = setSheet(d, 'o', 1, { name: 'Rest', columns: ['a', 'b'], sort: [{ column: 'a', direction: 'desc' }] });
    expect(sheetCards(e, 'o')[1]).toMatchObject({ name: 'Rest', columns: ['a', 'b'] });
    expect(sheetCards(e, 'o')[0]).toEqual(sheetCards(d, 'o')[0]);
    const old = setSheet(oldDef(), 'o', 0, { name: 'Other', columns: undefined, print: undefined });
    expect(settingsOf(old)).toMatchObject({ sheet: 'Other', file: 'R' });
    expect('columns' in settingsOf(old)).toBe(false);
    expect('print' in settingsOf(old)).toBe(false);
  });
});

describe('a change on the canvas', () => {
  const three = () => ok(addSheet(ok(addSheet(oldDef(), 'o', 'f:nomatch')), 'o', 'in:out'));
  it('does nothing to a step whose cards and connections agree, and returns the same object', () => {
    const d = three();
    expect(syncSheets(d, 'o')).toEqual({ definition: d, notes: [] });
    expect(syncSheets(oldDef(), 'o').definition).toEqual(oldDef());
  });
  it('removes the card of a connection that was removed, and the next connections are renumbered', () => {
    const d = three();
    const edge = resolvedEdges(d).find((e) => e.target === 'o' && e.targetHandle === 'in2')!;
    const after = deleteEdges(d, [edge.id]); // the canvas renumbers in3 as in2
    const r = syncSheets(after, 'o');
    expect(cardsOf(r.definition)).toEqual(['Rows|f:match', 'Timesheet|in:out']);
    expect(into(r.definition)).toEqual(['in1=f:match', 'in2=in:out']);
    expect(r.notes).toEqual([{ kind: 'removed', n: 2, name: 'Over 8' }]);
    expect(valid(r.definition)).toEqual([]);
  });
  it('adds a card at the end with the default name for a connection made on the canvas', () => {
    const d = ok(removeSheet(three(), 'o', 2));
    const c = connectSteps(d, { source: 'in', sourceHandle: 'out', target: 'o', targetHandle: 'in3' });
    expect(c.ok).toBe(true);
    const r = syncSheets((c as { definition: FlowDefinition }).definition, 'o');
    expect(cardsOf(r.definition)).toEqual(['Rows|f:match', 'Over 8|f:nomatch', 'Timesheet|in:out']);
    expect(r.notes).toEqual([{ kind: 'added', n: 3, name: 'Timesheet' }]);
    expect(valid(r.definition)).toEqual([]);
  });
  it('a second connection made on an old step converts it: the old settings become the first card', () => {
    const c = connectSteps(oldDef(), { source: 'f', sourceHandle: 'nomatch', target: 'o', targetHandle: 'in2' });
    const r = syncSheets((c as { definition: FlowDefinition }).definition, 'o');
    expect(hasOldShape(settingsOf(r.definition))).toBe(false);
    expect(sheetCards(r.definition, 'o')[0]).toMatchObject({ name: 'Rows', source: 'f:match', columns: ['x'], print: { enabled: true } });
    expect(cardsOf(r.definition)).toEqual(['Rows|f:match', 'Over 8|f:nomatch']);
    expect(r.notes).toEqual([{ kind: 'added', n: 2, name: 'Over 8' }]);
  });
  it('two sheets from one source are matched one for one', () => {
    let d = ok(addSheet(oldDef(), 'o', 'f:match'));
    d = ok(addSheet(d, 'o', 'in:out'));
    const edge = resolvedEdges(d).find((e) => e.target === 'o' && e.targetHandle === 'in1')!;
    const r = syncSheets(deleteEdges(d, [edge.id]), 'o');
    // Two sheets with one source cannot be told apart by the canvas: the earlier sheet is the one that is kept.
    expect(cardsOf(r.definition)).toEqual(['Rows|f:match', 'Timesheet|in:out']);
    expect(r.notes).toEqual([{ kind: 'removed', n: 2, name: 'Over 8' }]);
  });
});

describe('a connection replaced on the same input', () => {
  it('keeps the card and its settings and takes the new source', () => {
    let d = ok(addSheet(oldDef(), 'o', 'f:nomatch'));
    d = setSheet(d, 'o', 1, { name: 'Rest', columns: ['a'] });
    // The Setup tab replaces the edge on in2 by another source.
    const replaced: FlowDefinition = { ...d, edges: [...d.edges.filter((e) => !(e.target === 'o' && e.targetHandle === 'in2')), { source: 'in', sourceHandle: 'out', target: 'o', targetHandle: 'in2' }] };
    const r = syncSheets(replaced, 'o');
    expect(cardsOf(r.definition)).toEqual(['Rows|f:match', 'Rest|in:out']);
    expect(sheetCards(r.definition, 'o')[1]).toMatchObject({ columns: ['a'] });
    expect(r.notes).toEqual([]);
  });
});

describe('a name that takes a parameter', () => {
  it('stays a binding through add, move and remove', () => {
    let d = ok(addSheet(oldDef(), 'o', 'f:nomatch'));
    const node = d.nodes.find((n) => n.id === 'o')!;
    const sheets = node.settings.sheets as Record<string, unknown>[];
    d = { ...d, nodes: d.nodes.map((n) => (n.id === 'o' ? { ...n, settings: { ...n.settings, sheets: [{ ...sheets[0], name: { $param: 'title' } }, sheets[1]] } } : n)) };
    expect(sheetCards(d, 'o')[0]).toMatchObject({ name: 'Sheet1', nameBinding: { $param: 'title' } });
    const moved = ok(moveSheet(d, 'o', 0, 'down'));
    expect((settingsOf(moved).sheets as Record<string, unknown>[])[1]!.name).toEqual({ $param: 'title' });
    const added = ok(addSheet(d, 'o', 'in:out'));
    expect((settingsOf(added).sheets as Record<string, unknown>[])[0]!.name).toEqual({ $param: 'title' });
  });
});
