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
  enabled: { $param: 'on' },
  paper: { $param: 'paper' },
  orientation: 'landscape',
  fitWidth: { $param: 'fit' },
  dateLine: { $param: 'date' },
  header: [{ text: { $param: 'title' }, align: 'center', bold: { $param: 'bold' }, size: { $param: 'size' } }, { text: 'Plain', align: 'left', bold: false, size: 'normal' }],
  signers: [{ title: { $param: 'who' }, line: '(Ký)', name: { $param: 'who' } }],
};
const params = [P('on', 'boolean'), P('paper', 'text'), P('fit', 'boolean'), P('date', 'text'), P('title', 'text'), P('bold', 'boolean'), P('size', 'list', { options: ['normal', 'large'] }), P('who', 'text')];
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
    expect(bindingPaths(s)).toEqual(['print.enabled', 'print.paper', 'print.fitWidth', 'print.dateLine', 'print.header.0.text', 'print.header.0.bold', 'print.header.0.size', 'print.signers.0.title', 'print.signers.0.name']);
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
    expect(refs).toHaveLength(9);
  });
});

describe('the fields of the print layout that take a parameter', () => {
  it('are the switch, the page, the date line, and the fields of each header line and each signer', () => {
    for (const path of ['print.enabled', 'print.paper', 'print.orientation', 'print.margins', 'print.fitWidth', 'print.repeatHeader', 'print.pageNumbers', 'print.dateLine',
      'print.header.0.text', 'print.header.5.align', 'print.header.2.bold', 'print.header.3.size', 'print.signers.0.title', 'print.signers.4.line', 'print.signers.1.name']) {
      expect(printBindable(path), path).toBeDefined();
      expect(bindableSetting('output', path)?.optional, path).toBe(true);
    }
  });
  it('are of the type of their field: a choice of the paper, a flag for the switches, a text for the lines', () => {
    expect(printBindable('print.paper')).toMatchObject({ type: 'choice', choices: ['A4', 'A3', 'Letter'] });
    expect(printBindable('print.orientation')).toMatchObject({ type: 'choice', choices: ['portrait', 'landscape'] });
    expect(printBindable('print.fitWidth')?.type).toBe('boolean');
    expect(printBindable('print.header.0.size')).toMatchObject({ type: 'choice', choices: ['normal', 'large', 'xlarge'] });
    expect(printBindable('print.signers.0.line')?.type).toBe('text');
  });
  it('are only these: not the object, a list, a field that does not exist, and not on another step', () => {
    for (const path of ['print', 'print.header', 'print.signers', 'print.header.x.text', 'print.header.0', 'print.header.0.nope', 'print.signers.0.size', 'print.nope', 'print.paper.x']) expect(printBindable(path), path).toBeUndefined();
    expect(bindableSetting('input_file', 'print.paper')).toBeUndefined();
  });
  it('have a placeholder that is a valid value, so that a bound field checks and shows itself as a fixed one', () => {
    const placeholders = withBindingPlaceholders({ nodes: [{ type: 'output' as const, settings: { print } }] }).nodes[0]!.settings.print;
    const parsed = parsePrintSettings(placeholders);
    expect(parsed).toMatchObject({ enabled: true, paper: 'A4', orientation: 'landscape', fitWidth: true, dateLine: '' });
    expect(parsed.header[0]).toMatchObject({ text: '', align: 'center', bold: false, size: 'normal' });
    expect(parsed.signers[0]).toMatchObject({ title: '', name: '' });
  });
});

describe('a definition with bound fields of the print layout', () => {
  it('is valid when each parameter exists, and checks the layout with the placeholders', () => {
    expect(validateFlow(def()).ok).toBe(true);
  });
  it('names a parameter that the flow does not have, at the path of the field', () => {
    const r = validateFlow(def({ ...print, paper: { $param: 'missing' } }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.map((e) => e.message).join(' ')).toContain('print.paper');
  });
  it('refuses a binding that sits where no field takes one, and a binding of a wrong shape', () => {
    const a = validateFlow(def({ ...print, nope: { $param: 'who' } }));
    expect(a.ok).toBe(false);
    if (!a.ok) expect(a.errors.map((e) => e.message).join(' ')).toContain('print.nope');
    const b = validateFlow(def({ ...print, paper: { $param: 'paper', extra: 1 } }));
    expect(b.ok).toBe(false);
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
  const values = { on: true, paper: 'A3', fit: false, date: 'Ngày 5', title: 'BÁO CÁO', bold: true, size: 'large', who: 'Giám đốc' };
  it('puts the value of each parameter in its field and leaves the others alone', () => {
    const r = printOf(resolve(def(), values)) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- a test reads fields of a plain object
    expect(r).toMatchObject({ enabled: true, paper: 'A3', orientation: 'landscape', fitWidth: false, dateLine: 'Ngày 5' });
    expect(r.header[0]).toEqual({ text: 'BÁO CÁO', align: 'center', bold: true, size: 'large' });
    expect(r.header[1]).toEqual({ text: 'Plain', align: 'left', bold: false, size: 'normal' });
    expect(r.signers[0]).toEqual({ title: 'Giám đốc', line: '(Ký)', name: 'Giám đốc' });
    expect(parsePrintSettings(r).paper).toBe('A3');
  });
  it('does not change the definition that came in', () => {
    const d = def();
    const before = structuredClone(d);
    resolve(d, values);
    expect(d).toEqual(before);
  });
  it('leaves a field unset for a blank optional parameter, which is its default', () => {
    const r = printOf(resolve(def(), { ...values, paper: null, date: null, title: null })) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- a test reads fields of a plain object
    expect('paper' in r).toBe(false);
    expect('dateLine' in r).toBe(false);
    expect('text' in r.header[0]).toBe(false);
    expect(parsePrintSettings(r).paper).toBe('A4');
  });
  it('refuses a value that the field cannot take, naming the step and the field: a paper that is not offered, a text for a switch', () => {
    const paper = failure(() => resolve(def(), { ...values, paper: 'B5' }));
    expect(paper.messageId).toBe('engine.bindChoice');
    expect(paper.message).toContain('print.paper');
    expect(paper.message).toContain('A3, A4, Letter');
    const flag = failure(() => resolve(def({ ...print, pageNumbers: { $param: 'who' } }), values));
    expect(flag.messageId).toBe('engine.bindType');
    expect(flag.message).toContain('print.pageNumbers');
    expect(flag.nodeId).toBe('out');
  });
});
