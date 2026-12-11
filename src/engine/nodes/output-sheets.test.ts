import { describe, expect, it } from 'vitest';
import { EngineError } from '../types';
import { MAX_SHEETS, parseOutputSettings } from './output';
import { withSheetsVersion } from '../flow/steps-version';
import { FLOW_SCHEMA_VERSION, SHEETS_SCHEMA_VERSION, SUPPORTED_SCHEMA_VERSIONS } from '../flow/types';
import type { FlowDefinition } from '../flow/types';

// T10.5a: the shape of `settings.sheets` (SPEC 17.2), the old shape read as one sheet, and the version of the definition.
const card = (name: string, extra: Record<string, unknown> = {}) => ({ source: 'a:out', name, ...extra });
const message = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    if (e instanceof EngineError) return e.message;
    throw e;
  }
  return '';
};

describe('Output settings: the old shape is one sheet', () => {
  it('parses to one sheet with the settings of the step', () => {
    const s = parseOutputSettings({ file: 'R', format: 'xlsx', sheet: 'Rows', sort: [{ column: 'x', direction: 'desc' }], columns: ['x'], numberLikeText: ['x'] }, 'o');
    expect(s.shape).toBe('single');
    expect(s.sheets).toHaveLength(1);
    expect(s.sheets[0]).toMatchObject({ source: undefined, name: 'Rows', columns: ['x'], numberLikeText: ['x'], sort: [{ column: 'x', direction: 'desc' }], print: undefined });
    expect(s.sheet).toBe('Rows');
  });
  it('a csv step has one sheet with no name', () => {
    const s = parseOutputSettings({ file: 'R', format: 'csv' }, 'o');
    expect(s.sheets).toHaveLength(1);
    expect(s.sheets[0]!.name).toBeUndefined();
  });
});

describe('Output settings: sheets', () => {
  it('parses each card with its own sort, columns, number-like text and print layout', () => {
    const s = parseOutputSettings(
      {
        file: 'R',
        format: 'xlsx',
        sheets: [
          card('One', { sort: [{ column: 'x' }], columns: ['x', 'y'], numberLikeText: ['y'] }),
          { source: 'b:match', name: 'Two', print: { enabled: true, orientation: 'landscape' } },
        ],
      },
      'o',
    );
    expect(s.shape).toBe('sheets');
    expect(s.sheets.map((x) => x.name)).toEqual(['One', 'Two']);
    expect(s.sheets[0]).toMatchObject({ source: 'a:out', sort: [{ column: 'x', direction: 'asc' }], columns: ['x', 'y'], numberLikeText: ['y'], print: undefined });
    expect(s.sheets[1]!.source).toBe('b:match');
    expect(s.sheets[1]!.print?.orientation).toBe('landscape');
  });
  it('a card with an empty source is kept (the form shows it as "choose a step")', () => {
    const s = parseOutputSettings({ file: 'R', format: 'xlsx', sheets: [{ source: '', name: 'One' }] }, 'o');
    expect(s.sheets[0]!.source).toBe('');
  });
  it('refuses the old settings beside sheets, and names the setting', () => {
    for (const key of ['sheet', 'sort', 'columns', 'print', 'numberLikeText']) {
      const msg = message(() => parseOutputSettings({ file: 'R', format: 'xlsx', sheets: [card('One')], [key]: key === 'sheet' ? 'X' : [] }, 'o'));
      expect(msg).toContain(`"${key}"`);
      expect(msg).toContain('Output step "o"');
    }
  });
  it('refuses 0 and more than 20 sheets, a card that is not an object, a bad name and a bad source', () => {
    expect(message(() => parseOutputSettings({ format: 'xlsx', sheets: [] }, 'o'))).toContain('at least one sheet');
    const many = Array.from({ length: MAX_SHEETS + 1 }, (_, i) => card(`S${i}`));
    expect(message(() => parseOutputSettings({ format: 'xlsx', sheets: many }, 'o'))).toContain(`at most ${MAX_SHEETS} sheets`);
    expect(message(() => parseOutputSettings({ format: 'xlsx', sheets: Array.from({ length: MAX_SHEETS }, (_, i) => card(`S${i}`)) }, 'o'))).toBe('');
    expect(message(() => parseOutputSettings({ format: 'xlsx', sheets: 'x' }, 'o'))).toContain('"sheets" must be a list');
    expect(message(() => parseOutputSettings({ format: 'xlsx', sheets: [1] }, 'o'))).toContain('Sheet 1');
    expect(message(() => parseOutputSettings({ format: 'xlsx', sheets: [card('Bad:name')] }, 'o'))).toContain('Sheet 1');
    expect(message(() => parseOutputSettings({ format: 'xlsx', sheets: [{ name: 'One' }] }, 'o'))).toContain('"source"');
    expect(message(() => parseOutputSettings({ format: 'xlsx', sheets: [{ source: 'nocolon', name: 'One' }] }, 'o'))).toContain('"source"');
  });
  it('names the sheet that has the error', () => {
    expect(message(() => parseOutputSettings({ format: 'xlsx', sheets: [card('One'), card('Two', { columns: [] })] }, 'o'))).toContain('Sheet 2 ("Two")');
    expect(message(() => parseOutputSettings({ format: 'xlsx', sheets: [card('One', { sort: [{ column: 'x', expression: 'y' }] })] }, 'o'))).toContain('Sheet 1 ("One")');
    expect(message(() => parseOutputSettings({ format: 'xlsx', sheets: [card('One', { print: { enabled: true, paper: 'A9' } })] }, 'o'))).toContain('Sheet 1 ("One")');
  });
  it('the format csv has no sheets', () => {
    expect(message(() => parseOutputSettings({ file: 'R', format: 'csv', sheets: [card('One')] }, 'o'))).toContain('xlsx');
  });
});

describe('the version of a definition with sheets', () => {
  const def = (schemaVersion: FlowDefinition['schemaVersion'], settings: Record<string, unknown>): FlowDefinition => ({ schemaVersion, nodes: [{ id: 'o', type: 'output', settings }], edges: [] });
  it('is 6, and the app reads 1 to 8 (7 is the List columns step, Phase 12; 8 is a canvas, Phase 15)', () => {
    expect(SHEETS_SCHEMA_VERSION).toBe(6);
    expect(FLOW_SCHEMA_VERSION).toBe(7);
    expect([...SUPPORTED_SCHEMA_VERSIONS]).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it('becomes 6 when an Output step holds sheets, and not before', () => {
    expect(withSheetsVersion(def(4, { file: 'R', format: 'xlsx', sheets: [card('One')] })).schemaVersion).toBe(6);
    expect(withSheetsVersion(def(5, { file: 'R', format: 'xlsx', sheets: [card('One')] })).schemaVersion).toBe(6);
  });
  it('returns the same object for a definition without sheets, and never lowers a version', () => {
    const old = def(1, { file: 'R', format: 'xlsx', sheet: 'Rows' });
    expect(withSheetsVersion(old)).toBe(old);
    const six = def(6, { file: 'R', format: 'xlsx', sheet: 'Rows' });
    expect(withSheetsVersion(six)).toBe(six);
  });
});

describe('old definitions keep their bytes', () => {
  it('the acceptance flow validates, every Output step is one sheet, and opening it changes nothing', async () => {
    const { readFileSync } = await import('node:fs');
    const { validateFlow } = await import('../flow/validate');
    const text = readFileSync('flows/monthly-timesheet.flow.json', 'utf8');
    const flow = JSON.parse(text) as FlowDefinition;
    const r = validateFlow(flow);
    expect(r.ok).toBe(true);
    const outputs = flow.nodes.filter((n) => n.type === 'output');
    expect(outputs.length).toBeGreaterThan(0);
    for (const n of outputs) {
      const s = parseOutputSettings(n.settings, n.id);
      expect(s.shape).toBe('single');
      expect(s.sheets).toHaveLength(1);
    }
    expect(withSheetsVersion(flow)).toBe(flow);
    expect(JSON.stringify(flow)).toBe(JSON.stringify(JSON.parse(text)));
  });
  it('sheets need schemaVersion 6, and the message says so', async () => {
    const { validateFlow } = await import('../flow/validate');
    const flow = (v: number) => ({ schemaVersion: v, nodes: [{ id: 'i', type: 'input_file', settings: {} }, { id: 'o', type: 'output', settings: { file: 'R', format: 'xlsx', sheets: [card('One')] } }], edges: [{ source: 'i', target: 'o' }] });
    const old = validateFlow(flow(5));
    expect(old.ok).toBe(false);
    expect(!old.ok && old.errors.some((e) => e.message.includes('schemaVersion 6') && e.nodeId === 'o')).toBe(true);
    const fresh = validateFlow(flow(6));
    expect(!fresh.ok && fresh.errors.some((e) => e.message.includes('needs schemaVersion 6'))).toBe(false);
  });
});
