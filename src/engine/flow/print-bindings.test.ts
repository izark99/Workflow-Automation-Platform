import { describe, expect, it } from 'vitest';
import { bindableSetting, printBindable, withBindingPlaceholders } from './bindable';
import { bindingPaths, bindingsOf, deleteAt, getAt, setAt } from './bindings';
import { resolveParameterValues } from './parameter-values';
import type { FlowParameter } from './parameters';
import { resolveBindings } from './resolve-bindings';
import { validateFlow } from './validate';
import type { FlowDefinition } from './types';
import { parsePrintSettings } from '../output/print/settings';
import { EngineError } from '../types';

// The fields of the print layout take a parameter like any other setting (SPEC 13.3 and 16.1): a binding sits at a path inside `print`.
const P = (key: string, type: FlowParameter['type'], extra: Partial<FlowParameter> = {}): FlowParameter => ({ key, label: key.toUpperCase(), type, required: false, ...extra });
const print = {
  enabled: true,
  paper: 'A3',
  orientation: 'landscape',
  dateLine: { $param: 'date' },
  header: [{ text: { $param: 'title' }, align: 'center', bold: true, size: 'large' }, { text: 'Plain', align: 'left', bold: false, size: 'normal' }],
  signers: [{ title: { $param: 'who' }, line: { $param: 'line' }, name: { $param: 'who' } }],
};
const params = [P('date', 'text'), P('title', 'text'), P('who', 'text'), P('line', 'list', { options: ['(Ký)', '(Ký tên)'] }), P('flag', 'boolean')];
const def = (p: unknown = print, over: Record<string, unknown> = {}): FlowDefinition =>
  ({ schemaVersion: 5, parameters: params, nodes: [{ id: 'in', type: 'input_file', settings: { key: 'k' } }, { id: 'out', type: 'output', label: 'Report', settings: { file: 'R', format: 'xlsx', sheet: 'S', print: p } }], edges: [{ source: 'in', target: 'out' }], ...over }) as unknown as FlowDefinition;
const resolve = (d: FlowDefinition, values: Record<string, string | number | boolean | null>) => resolveBindings(d, resolveParameterValues(d.parameters ?? [], values));
const printOf = (d: FlowDefinition) => d.nodes[1]!.settings.print as Record<string, unknown>;
const failure = (fn: () => unknown): EngineError => {
  try {
    fn();
  } catch (e) {
    return e as EngineError;
  }
  throw new Error('no error');
};

describe('the path of a binding', () => {
  const s = { file: 'R', print };
  it('names the bindings of the print layout by their path, in the order of the settings', () => {
    expect(bindingPaths(s)).toEqual(['print.dateLine', 'print.header.0.text', 'print.signers.0.title', 'print.signers.0.line', 'print.signers.0.name']);
    expect(bindingPaths({ file: { $param: 'f' } })).toEqual(['file']);
    expect(bindingPaths({ columns: [{ a: { $param: 'x' } }] })).toEqual([]);
  });
  it('reads, sets and deletes a field at a path without changing what came in', () => {
    const before = structuredClone(s);
    expect(getAt(s, 'print.header.0.text')).toEqual({ $param: 'title' });
    expect(getAt(s, 'print.nope.1.x')).toBeUndefined();
    const set = setAt(s, 'print.header.1.text', 'New') as typeof s;
    expect(set.print.header[1]!.text).toBe('New');
    expect(set.print.header[0]).toBe(s.print.header[0]);
    expect((deleteAt(s, 'print.header.0.text') as typeof s).print.header[0]).toMatchObject({ align: 'center' });
    expect(getAt(deleteAt(s, 'print.header.0.text'), 'print.header.0.text')).toBeUndefined();
    expect(s).toEqual(before);
  });
  it('lists the bindings of a definition with the path of each', () => {
    const refs = bindingsOf(def());
    expect(refs.map((r) => `${r.nodeId}:${r.setting}=${r.key}`)).toContain('out:print.signers.0.title=who');
    expect(refs).toHaveLength(5);
  });
});

describe('the fields of the print layout that take a parameter', () => {
  it('are the text boxes: the date line, the text of each header line, the title, line and name of each signer', () => {
    for (const path of ['print.dateLine', 'print.header.0.text', 'print.header.5.text', 'print.signers.0.title', 'print.signers.4.line', 'print.signers.1.name']) {
      expect(printBindable(path), path).toBeDefined();
      expect(bindableSetting('output', path)).toMatchObject({ type: 'text', optional: true });
    }
    expect(printBindable('print.signers.0.line')?.placeholder).toBe('(Ký, ghi rõ họ tên)');
  });
  it('are only these: not the switches, the choices, the alignment, bold or size, not the object or a list, and not on another step', () => {
    for (const path of ['print', 'print.enabled', 'print.paper', 'print.orientation', 'print.margins', 'print.fitWidth', 'print.repeatHeader', 'print.pageNumbers', 'print.header', 'print.signers',
      'print.header.0.align', 'print.header.0.bold', 'print.header.0.size', 'print.header.x.text', 'print.header.0', 'print.signers.0.size', 'print.nope', 'print.dateLine.x']) expect(printBindable(path), path).toBeUndefined();
    expect(bindableSetting('input_file', 'print.dateLine')).toBeUndefined();
  });
  it('have a placeholder that is a valid value, so that a bound field checks and shows itself as a fixed one', () => {
    const placeholders = withBindingPlaceholders({ nodes: [{ type: 'output' as const, settings: { print } }] }).nodes[0]!.settings.print;
    const parsed = parsePrintSettings(placeholders);
    expect(parsed).toMatchObject({ enabled: true, paper: 'A3', orientation: 'landscape', dateLine: '' });
    expect(parsed.header[0]).toMatchObject({ text: '', align: 'center', bold: true, size: 'large' });
    expect(parsed.signers[0]).toMatchObject({ title: '', line: '(Ký, ghi rõ họ tên)', name: '' });
  });
});

describe('a definition with bound fields of the print layout', () => {
  it('is valid when each parameter exists, and checks the layout with the placeholders', () => {
    expect(validateFlow(def()).ok).toBe(true);
  });
  it('names a parameter that the flow does not have, at the path of the field', () => {
    const r = validateFlow(def({ ...print, dateLine: { $param: 'missing' } }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.map((e) => e.message).join(' ')).toContain('print.dateLine');
  });
  it('refuses a binding that sits where no field takes one, and a binding of a wrong shape', () => {
    const a = validateFlow(def({ ...print, nope: { $param: 'who' } }));
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.errors.map((e) => e.message).join(' ')).toContain('print.nope');
    const b = validateFlow(def({ ...print, dateLine: { $param: 'date', extra: 1 } }));
    expect(b.ok).toBe(false);
    // The switches and the choices of the group are set in the form: a binding there is refused.
    const d = validateFlow(def({ ...print, paper: { $param: 'date' } }));
    expect(d.ok).toBe(false);
    if (!d.ok) expect(d.errors.map((e) => e.message).join(' ')).toContain('print.paper');
    const c = validateFlow(def({ ...print, header: [{ text: 'x', align: 'left', bold: false, size: 'normal', nope: { $param: 'who' } }] }));
    expect(c.ok).toBe(false);
  });
  it('needs schemaVersion 5 for a layout, and so has version 3 for the bindings', () => {
    expect(validateFlow(def(print, { schemaVersion: 3 })).ok).toBe(false);
  });
  it('still reports a layout that is wrong in a field that is not bound', () => {
    const r = validateFlow(def({ ...print, orientation: 'sideways' }));
    expect(r.ok).toBe(false);
  });
});

describe('resolving the bound fields of the print layout', () => {
  const values = { date: 'Ngày 5', title: 'BÁO CÁO', who: 'Giám đốc', line: '(Ký tên)', flag: true };
  it('puts the value of each parameter in its field and leaves the others alone', () => {
    const r = printOf(resolve(def(), values)) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- a test reads fields of a plain object
    expect(r).toMatchObject({ enabled: true, paper: 'A3', orientation: 'landscape', dateLine: 'Ngày 5' });
    expect(r.header[0]).toEqual({ text: 'BÁO CÁO', align: 'center', bold: true, size: 'large' });
    expect(r.header[1]).toEqual({ text: 'Plain', align: 'left', bold: false, size: 'normal' });
    expect(r.signers[0]).toEqual({ title: 'Giám đốc', line: '(Ký tên)', name: 'Giám đốc' });
    expect(parsePrintSettings(r).signers[0]!.line).toBe('(Ký tên)');
  });
  it('does not change the definition that came in', () => {
    const d = def();
    const before = structuredClone(d);
    resolve(d, values);
    expect(d).toEqual(before);
  });
  it('leaves a field unset for a blank optional parameter, which is its default', () => {
    const r = printOf(resolve(def(), { ...values, date: null, title: null, line: null })) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- a test reads fields of a plain object
    expect('dateLine' in r).toBe(false);
    expect('text' in r.header[0]).toBe(false);
    expect('line' in r.signers[0]).toBe(false);
    expect(parsePrintSettings(r).signers[0]!.line).toBe('(Ký, ghi rõ họ tên)');
  });
  it('refuses a value that the field cannot take, naming the step and the field: a yes/no parameter for a text', () => {
    const e = failure(() => resolve(def({ ...print, dateLine: { $param: 'flag' } }), values));
    expect(e.messageId).toBe('engine.bindType');
    expect(e.message).toContain('print.dateLine');
    expect(e.nodeId).toBe('out');
  });
});
