import { describe, expect, it } from 'vitest';
import { exportFlow } from '../../engine/flow-io/export';
import type { FlowDefinition } from '../../engine/flow/types';
import { LocalStore, MemoryAdapter } from '../../store/local-store';
import { seedSnapshot } from '../../store/seed';
import type { DataStore, FlowRecord } from '../../store/types';
import { StoreError } from '../../store/types';
import { IMPORT_ERROR_LIMIT, MAX_FLOW_NAME, importFlow, importStateOf, limitErrors, nameFromFile, nameProblem, readImportFile, summarizeFlow } from './import-flow-logic';

const def: FlowDefinition = {
  schemaVersion: 7,
  nodes: [
    { id: 'in', type: 'input_file', settings: { key: 'k' }, position: { x: 0, y: 0 } },
    { id: 's1', type: 'sort', settings: { keys: [] }, position: { x: 1, y: 0 } },
    { id: 's2', type: 'sort', settings: { keys: [] }, position: { x: 2, y: 0 } },
    { id: 'q', type: 'sql', settings: { sql: 'SELECT * FROM in1' }, position: { x: 3, y: 0 } },
  ],
  edges: [
    { source: 'in', target: 's1' },
    { source: 's1', target: 's2' },
    { source: 's2', target: 'q' },
  ],
  parameters: [{ key: 'p', label: 'P', type: 'text', required: false } as never],
};
const text = exportFlow(def, 'Any', 1).text;
const ctx = { refTableNames: [] as string[] };

describe('nameFromFile', () => {
  it.each([
    ['Monthly timesheet-v3.flow.json', 'Monthly timesheet-v3'],
    ['report.json', 'report'],
    ['REPORT.FLOW.JSON', 'REPORT'],
    ['Bảng công.flow.json', 'Bảng công'],
    ['a.b.flow.json', 'a.b'],
    ['no extension', 'no extension'],
    ['  padded  .json', 'padded'],
    ['.flow.json', ''],
  ])('%s gives %s', (file, name) => expect(nameFromFile(file)).toBe(name));
  it('cuts a long name to the limit so that the field is valid at once', () => {
    expect(Array.from(nameFromFile(`${'a'.repeat(150)}.flow.json`))).toHaveLength(MAX_FLOW_NAME);
  });
});

describe('nameProblem', () => {
  it('needs a name, and at most 100 characters', () => {
    expect(MAX_FLOW_NAME).toBe(100);
    expect(nameProblem('')).toBe('empty');
    expect(nameProblem('   ')).toBe('empty');
    expect(nameProblem('a'.repeat(100))).toBeNull();
    expect(nameProblem('a'.repeat(101))).toBe('tooLong');
  });
  it('counts characters, not code units', () => {
    expect(nameProblem('😀'.repeat(100))).toBeNull();
  });
});

describe('importStateOf', () => {
  it('is empty before a file is chosen', () => {
    expect(importStateOf(null, ctx)).toEqual({ kind: 'empty' });
  });
  it('lists errors and gives no definition', () => {
    const s = importStateOf('{"schemaVersion": 1, "nodes": [,]}', ctx);
    expect(s.kind).toBe('errors');
    if (s.kind === 'errors') expect(s.errors.length).toBeGreaterThan(0);
  });
  it('is valid with a summary and the warnings (a missing table, each SQL step)', () => {
    const withLookup = { ...def, nodes: [...def.nodes, { id: 'l', type: 'reference_table', settings: { table: 'Limits' }, position: { x: 0, y: 1 } }] };
    const s = importStateOf(exportFlow(withLookup as never, 'X', 1).text, ctx);
    expect(s.kind).toBe('valid');
    if (s.kind !== 'valid') return;
    expect(s.warnings.map((w) => w.step?.id)).toEqual(['q', 'l']);
    expect(s.summary).toMatchObject({ steps: 5, parameters: 1, schemaVersion: 7 });
    expect(s.fileName).toBe('X');
  });
  it('is the same for the same text', () => {
    expect(importStateOf(text, ctx)).toEqual(importStateOf(text, ctx));
  });
});

describe('readImportFile', () => {
  const file = (body: string, size = body.length) => ({ name: 'a.flow.json', size, text: async () => body });
  it('reads and checks the text of a file', async () => {
    expect((await readImportFile(file(text), ctx)).kind).toBe('valid');
    expect((await readImportFile(file('nothing here'), ctx)).kind).toBe('errors');
  });
  it('refuses a file above 2 MB without reading it', async () => {
    let read = false;
    const big = { name: 'big.json', size: 2 * 1024 * 1024 + 1, text: async () => ((read = true), '') };
    const state = await readImportFile(big, ctx);
    expect(read).toBe(false);
    expect(state.kind === 'errors' && state.errors[0]!.message).toMatch(/2 MB/);
  });
});

describe('summarizeFlow', () => {
  it('counts the steps by type in the order of the step list, and the parameters', () => {
    expect(summarizeFlow(def)).toEqual({
      steps: 4,
      byType: [{ type: 'input_file', count: 1 }, { type: 'sql', count: 1 }, { type: 'sort', count: 2 }],
      parameters: 1,
      schemaVersion: 7,
    });
  });
  it('counts no parameters for an old definition', () => {
    expect(summarizeFlow({ schemaVersion: 1, nodes: [], edges: [] }).parameters).toBe(0);
  });
});

describe('limitErrors', () => {
  const list = (n: number) => Array.from({ length: n }, (_, i) => ({ message: `e${i}` }));
  it('shows up to 20 and counts the rest', () => {
    expect(IMPORT_ERROR_LIMIT).toBe(20);
    expect(limitErrors(list(27))).toMatchObject({ more: 7 });
    expect(limitErrors(list(27)).shown).toHaveLength(20);
    expect(limitErrors(list(20))).toMatchObject({ more: 0 });
    expect(limitErrors(list(3)).shown).toHaveLength(3);
  });
});

// ---- the sequence of calls ----

function fakeStore(failAt: 'none' | 'create' | 'save' | 'rollback') {
  const calls: string[] = [];
  const flow = { id: 'f1', name: 'x', scope: 'personal', versions: [{ versionNo: 1 }] } as unknown as FlowRecord;
  const store = {
    createFlow: async (input: { name: string; scope: string }) => {
      calls.push(`createFlow:${input.name}:${input.scope}`);
      if (failAt === 'create') throw new StoreError('conflict', 'You have reached the limit of flows.');
      return flow;
    },
    saveFlowVersion: async (id: string, no: number, patch: { definition?: unknown; validFrom?: string }) => {
      calls.push(`saveFlowVersion:${id}:${no}:${patch.validFrom}:${JSON.stringify(patch.definition).length > 0}`);
      if (failAt === 'save' || failAt === 'rollback') throw new Error('save failed');
      return flow;
    },
    deleteFlow: async (id: string) => {
      calls.push(`deleteFlow:${id}`);
      if (failAt === 'rollback') throw new Error('delete failed');
    },
    publishFlowVersion: async () => {
      calls.push('publish');
      return flow;
    },
  };
  return { store: store as unknown as DataStore, calls };
}
const input = { name: 'Imported', firstDay: '2026-12-01', definition: def };

describe('importFlow: the sequence', () => {
  it('makes a personal flow, then saves the definition with the first day, and never publishes', async () => {
    const { store, calls } = fakeStore('none');
    const out = await importFlow(store, input);
    expect(out.ok).toBe(true);
    expect(calls).toEqual(['createFlow:Imported:personal', 'saveFlowVersion:f1:1:2026-12-01:true']);
  });
  it('trims the name', async () => {
    const { store, calls } = fakeStore('none');
    await importFlow(store, { ...input, name: '  Imported  ' });
    expect(calls[0]).toBe('createFlow:Imported:personal');
  });
  it('stops at a refused createFlow (the flow limit) with its error, and leaves nothing', async () => {
    const { store, calls } = fakeStore('create');
    const out = await importFlow(store, input);
    expect(out).toMatchObject({ ok: false, stage: 'create', leftover: null });
    if (!out.ok) expect((out.error as Error).message).toMatch(/limit/);
    expect(calls).toEqual(['createFlow:Imported:personal']);
  });
  it('deletes the new flow again when saving the definition fails', async () => {
    const { store, calls } = fakeStore('save');
    const out = await importFlow(store, input);
    expect(out).toMatchObject({ ok: false, stage: 'save', leftover: null });
    expect(calls).toEqual(['createFlow:Imported:personal', 'saveFlowVersion:f1:1:2026-12-01:true', 'deleteFlow:f1']);
  });
  it('says which flow stays when the rollback fails too', async () => {
    const { store } = fakeStore('rollback');
    const out = await importFlow(store, input);
    expect(out).toMatchObject({ ok: false, stage: 'save' });
    if (!out.ok) expect(out.leftover).toEqual({ id: 'f1', name: 'x' });
  });
});

describe('importFlow on LocalStore', () => {
  const NOW = new Date('2026-12-07T08:00:00.000Z');
  const make = () => new LocalStore({ adapter: new MemoryAdapter(), seed: seedSnapshot, now: () => NOW });

  it('makes a personal draft v1 that holds the definition and the first day', async () => {
    const store = make();
    const out = await importFlow(store, input);
    if (!out.ok) throw new Error('expected ok');
    const flow = await store.getFlow(out.flow.id);
    expect(flow).toMatchObject({ name: 'Imported', scope: 'personal' });
    expect(flow.versions).toHaveLength(1);
    expect(flow.versions[0]).toMatchObject({ versionNo: 1, status: 'draft', validFrom: '2026-12-01' });
    expect(flow.versions[0]!.definition).toEqual(def);
    // The import writes no change note of its own: this is the note that createFlow gives every new flow.
    expect(flow.versions[0]!.changeNote).toBe('First version');
  });
  it('refuses at the flow limit, with the message of Create flow, and no flow is made', async () => {
    const store = make();
    const lan = (await store.listUsers()).find((u) => u.id === 'user-lan')!;
    await store.saveUser({ ...lan, maxFlows: 0 });
    await store.switchUser('user-lan');
    const before = (await store.listFlows()).length;
    const out = await importFlow(store, input);
    expect(out).toMatchObject({ ok: false, stage: 'create' });
    expect((await store.listFlows()).length).toBe(before);
  });
});
