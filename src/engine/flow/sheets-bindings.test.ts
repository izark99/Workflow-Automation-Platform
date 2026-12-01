import { describe, expect, it } from 'vitest';
import { bindableSetting, sheetBindable, withBindingPlaceholders } from './bindable';
import { bindingPaths, bindingsOf } from './bindings';
import { resolveParameterValues } from './parameter-values';
import type { FlowParameter } from './parameters';
import { resolveBindings } from './resolve-bindings';
import { validateFlow } from './validate';
import type { FlowDefinition } from './types';
import { parseOutputSettings } from '../nodes/output';
import { EngineError } from '../types';

// T10.6: the name and the text boxes of the print layout of each sheet take a parameter, at `sheets.N.name` and `sheets.N.print...` (SPEC 17.2 item 7).
const P = (key: string, type: FlowParameter['type'], extra: Partial<FlowParameter> = {}): FlowParameter => ({ key, label: key.toUpperCase(), type, required: false, ...extra });
const params = [P('name', 'text'), P('title', 'text'), P('who', 'text'), P('flag', 'boolean')];
const sheets = [
  { source: 'f:match', name: { $param: 'name' }, print: { enabled: true, header: [{ text: { $param: 'title' }, align: 'center', bold: true, size: 'large' }], signers: [{ title: { $param: 'who' }, line: '(x)', name: '' }] } },
  { source: 'f:nomatch', name: 'Rest' },
];
const def = (s: unknown = sheets, version = 6): FlowDefinition =>
  ({
    schemaVersion: version,
    parameters: params,
    nodes: [{ id: 'in', type: 'input_file', settings: { key: 'k' } }, { id: 'f', type: 'filter', settings: { condition: '[x] > 1' } }, { id: 'out', type: 'output', label: 'Report', settings: { file: 'R', format: 'xlsx', sheets: s } }],
    edges: [{ source: 'in', target: 'f' }, { source: 'f', sourceHandle: 'match', target: 'out', targetHandle: 'in1' }, { source: 'f', sourceHandle: 'nomatch', target: 'out', targetHandle: 'in2' }],
  }) as unknown as FlowDefinition;
const resolve = (d: FlowDefinition, values: Record<string, string | number | boolean | null>) => resolveBindings(d, resolveParameterValues(d.parameters ?? [], values));
const cards = (d: FlowDefinition) => d.nodes[2]!.settings.sheets as Record<string, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any -- a test reads fields of plain objects

describe('the path of a binding in a sheet', () => {
  it('names the bindings of the sheets by their path', () => {
    expect(bindingPaths({ sheets })).toEqual(['sheets.0.name', 'sheets.0.print.header.0.text', 'sheets.0.print.signers.0.title']);
    expect(bindingsOf(def()).map((r) => `${r.setting}=${r.key}`)).toEqual(['sheets.0.name=name', 'sheets.0.print.header.0.text=title', 'sheets.0.print.signers.0.title=who']);
  });
});

describe('the fields of a sheet that take a parameter', () => {
  it('are the name and the text boxes of its print layout, for any sheet number', () => {
    for (const path of ['sheets.0.name', 'sheets.19.name', 'sheets.1.print.dateLine', 'sheets.2.print.header.0.text', 'sheets.0.print.signers.3.title', 'sheets.0.print.signers.0.line', 'sheets.0.print.signers.0.name']) {
      expect(sheetBindable(path), path).toBeDefined();
      expect(bindableSetting('output', path)?.name).toBe(path);
    }
    expect(bindableSetting('output', 'sheets.0.name')).toMatchObject({ type: 'text', optional: false });
    expect(bindableSetting('output', 'sheets.0.print.dateLine')).toMatchObject({ type: 'text', optional: true });
  });
  it('are only these: not the source, the sort, the columns, the switches or the choices, and not on another step', () => {
    for (const path of ['sheets', 'sheets.0', 'sheets.0.source', 'sheets.0.sort', 'sheets.0.columns', 'sheets.0.numberLikeText', 'sheets.0.print', 'sheets.0.print.enabled', 'sheets.0.print.paper', 'sheets.0.print.header.0.align', 'sheets.x.name', 'sheets.0.name.x', 'sheets.0.nope']) {
      expect(sheetBindable(path), path).toBeUndefined();
    }
    expect(bindableSetting('input_file', 'sheets.0.name')).toBeUndefined();
  });
  it('have placeholders that are valid values, so that a bound sheet checks as a fixed one', () => {
    const settings = withBindingPlaceholders({ nodes: [{ type: 'output' as const, settings: { file: 'R', format: 'xlsx', sheets } }] }).nodes[0]!.settings;
    const parsed = parseOutputSettings(settings, 'out');
    expect(parsed.sheets[0]!.name).toBe('Sheet1');
    expect(parsed.sheets[0]!.print?.header[0]?.text).toBe('');
  });
});

describe('a definition with bound sheets', () => {
  it('is valid when each parameter exists', () => {
    const r = validateFlow(def());
    expect(r.ok, JSON.stringify(!r.ok && r.errors)).toBe(true);
  });
  it('names a parameter that the flow does not have, at the path of the field', () => {
    const r = validateFlow(def([{ ...sheets[0]!, name: { $param: 'missing' } }, sheets[1]]));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.map((e) => e.message).join(' ')).toContain('sheets.0.name');
  });
  it('refuses a binding in the source, in the sort or in a switch of the layout', () => {
    for (const [field, value] of [['source', { $param: 'name' }], ['columns', [{ $param: 'name' }]], ['print', { enabled: { $param: 'flag' } }]] as const) {
      const r = validateFlow(def([{ ...sheets[0]!, [field]: value }, sheets[1]]));
      expect(r.ok, field).toBe(false);
    }
  });
  it('checks the print layout of each sheet, with its tokens', () => {
    const bad = { source: 'f:nomatch', name: 'Rest', print: { enabled: true, header: [{ text: 'Report {nope}', align: 'left', bold: false, size: 'normal' }], signers: [] } };
    const r = validateFlow(def([sheets[0], bad]));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.map((e) => e.message).join(' ')).toContain('{nope}');
  });
  it('needs schemaVersion 6', () => {
    expect(validateFlow(def(sheets, 5)).ok).toBe(false);
  });
});

describe('resolving the bound sheets', () => {
  it('puts the value of each parameter in its field and leaves the others alone', () => {
    const r = resolve(def(), { name: 'Hours', title: 'BÁO CÁO', who: 'Giám đốc', flag: true });
    expect(cards(r)[0]!.name).toBe('Hours');
    expect(cards(r)[0]!.print.header[0].text).toBe('BÁO CÁO');
    expect(cards(r)[0]!.print.signers[0]).toEqual({ title: 'Giám đốc', line: '(x)', name: '' });
    expect(cards(r)[1]).toEqual(sheets[1]);
    expect(parseOutputSettings(r.nodes[2]!.settings, 'out').sheets.map((s) => s.name)).toEqual(['Hours', 'Rest']);
  });
  it('does not change the definition that came in', () => {
    const d = def();
    const before = structuredClone(d);
    resolve(d, { name: 'Hours' });
    expect(d).toEqual(before);
  });
  it('a blank optional field is left unset, and a blank sheet name is an error that names the sheet', () => {
    const r = resolve(def(), { name: 'Hours', title: null, who: null });
    expect('text' in cards(r)[0]!.print.header[0]).toBe(false);
    let e: unknown;
    try {
      resolve(def(), { name: null });
    } catch (x) {
      e = x;
    }
    expect(e).toBeInstanceOf(EngineError);
    expect((e as EngineError).message).toContain('sheets.0.name');
  });
  it('refuses a value that the field cannot take: a yes/no parameter for a name', () => {
    let e: EngineError | undefined;
    try {
      resolve(def([{ ...sheets[0]!, name: { $param: 'flag' } }, sheets[1]]), { flag: true });
    } catch (x) {
      e = x as EngineError;
    }
    expect(e?.messageId).toBe('engine.bindType');
    expect(e?.message).toContain('sheets.0.name');
  });
});
