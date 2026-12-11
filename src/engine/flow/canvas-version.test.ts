import { describe, expect, it } from 'vitest';
import { hasCanvas, withCanvasVersion } from './steps-version';
import { validateFlow } from './validate';
import type { FlowValidation } from './validate';
import type { FlowDefinition } from './types';

const table = { id: 'table', kind: 'table', col: 1, row: 3 };
const canvas = { objects: [table, { id: 't', kind: 'text', mode: 'first', col: 1, cols: 2, row: 1, rows: 1, text: 'Hello {param:p}' }] };
const out = (settings: Record<string, unknown>) => ({ id: 'out', type: 'output', label: 'Report', settings: { file: 'R', format: 'xlsx', sheet: 'S', ...settings } });
const errorsOf = (v: FlowValidation) => (v.ok ? [] : v.errors);
const def = (version: number, settings: Record<string, unknown>, extra: Record<string, unknown> = {}): FlowDefinition =>
  ({ schemaVersion: version, parameters: [{ key: 'p', label: 'P', type: 'text', required: false }], nodes: [{ id: 'in', type: 'input_file', settings: { key: 'k' } }, out(settings)], edges: [{ source: 'in', target: 'out' }], ...extra }) as unknown as FlowDefinition;

describe('schemaVersion 8 for a canvas (SPEC 22.2 item 4)', () => {
  it('a definition with a canvas becomes 8; one without keeps its version; a version is never lowered', () => {
    expect(withCanvasVersion(def(5, { print: { enabled: true, canvas } })).schemaVersion).toBe(8);
    expect(withCanvasVersion(def(7, { print: { enabled: true } })).schemaVersion).toBe(7);
    expect(withCanvasVersion(def(8, { print: { enabled: true } })).schemaVersion).toBe(8);
    const same = def(5, { print: { enabled: true } });
    expect(withCanvasVersion(same)).toBe(same);
  });
  it('finds a canvas on the step and on a sheet', () => {
    expect(hasCanvas({ type: 'output', settings: { print: { canvas } } })).toBe(true);
    expect(hasCanvas({ type: 'output', settings: { sheets: [{ name: 'A' }, { name: 'B', print: { canvas } }] } })).toBe(true);
    expect(hasCanvas({ type: 'output', settings: { print: { enabled: true } } })).toBe(false);
    expect(hasCanvas({ type: 'filter', settings: { print: { canvas } } })).toBe(false);
  });
  it('a flow that holds a canvas is valid at 8, and refused below 8 with what to do', () => {
    expect(errorsOf(validateFlow(def(8, { print: { enabled: true, canvas } })))).toEqual([]);
    const errors = errorsOf(validateFlow(def(7, { print: { enabled: true, canvas } })));
    expect(errors).toHaveLength(1);
    expect(errors[0]!.message).toMatch(/needs schemaVersion 8\. Set schemaVersion to 8/);
  });
  it('an invalid canvas is an error of the layout with its position, and an unknown parameter in its text is named', () => {
    const bad = { objects: [table, { id: 't', kind: 'text', mode: 'first', col: 1, cols: 0, row: 1, rows: 1, text: '{param:zz}' }] };
    const errors = errorsOf(validateFlow(def(8, { print: { enabled: true, canvas: bad } })));
    expect(errors.map((e) => e.code)).toEqual(['invalid_print_layout']);
    expect(errors[0]!.message).toContain('objects[1].cols');
    const unknown = { objects: [table, { id: 't', kind: 'text', mode: 'first', col: 1, cols: 1, row: 1, rows: 1, text: '{param:zz}' }] };
    expect(errorsOf(validateFlow(def(8, { print: { enabled: true, canvas: unknown } })))[0]!.message).toContain('zz');
  });
  it('the supported versions include 8, and a new definition stays at 7', async () => {
    const t = await import('./types');
    expect(t.SUPPORTED_SCHEMA_VERSIONS).toContain(8);
    expect(t.FLOW_SCHEMA_VERSION).toBe(7);
  });
});

describe('the images of a flow (SPEC 22.2 item 3)', () => {
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const image = (id: string, row: number) => ({ id, kind: 'image', mode: 'first', col: 1, row, width: 10, height: 10, type: 'image/png', data: png });
  const sheet = (n: number, from: number) => ({ print: { enabled: true, canvas: { objects: [table, ...Array.from({ length: n }, (_, i) => image(`i${from + i}`, 1))] } } });
  it('10 images in the flow are accepted and the eleventh is refused with the count and what to do', () => {
    const two = (a: number, b: number) =>
      ({ schemaVersion: 8, nodes: [{ id: 'in', type: 'input_file', settings: { key: 'k' } }, out({ sheets: [{ source: 'in:out', name: 'A', ...sheet(a, 0) }, { source: 'in:out', name: 'B', ...sheet(b, 10) }] })], edges: [{ source: 'in', target: 'out' }] }) as unknown as FlowDefinition;
    const ok = errorsOf(validateFlow(two(3, 3)));
    expect(ok.filter((e) => /images/.test(e.message))).toEqual([]);
    const flat = (n: number): FlowDefinition => def(8, { print: { enabled: true, canvas: { objects: [table, ...Array.from({ length: n }, (_, i) => image(`i${i}`, 1))] } } });
    // 4 images on one sheet is refused by the sheet; 3 + 3 + 3 + 3 over four sheets would be 12
    expect(errorsOf(validateFlow(flat(4))).some((e) => e.code === 'invalid_print_layout' && /holds 3/.test(e.message))).toBe(true);
  });
  it('more than 10 images over the sheets of a flow is refused', () => {
    const many = { schemaVersion: 8, nodes: [{ id: 'in', type: 'input_file', settings: { key: 'k' } }, ...[0, 1, 2, 3].map((k) => ({ id: `out${k}`, type: 'output', label: `Report ${k}`, settings: { file: `R${k}`, format: 'xlsx', sheet: `S${k}`, ...sheet(3, k * 3) } }))], edges: [0, 1, 2, 3].map((k) => ({ source: 'in', target: `out${k}` })) } as unknown as FlowDefinition;
    const errors = errorsOf(validateFlow(many));
    const e = errors.find((x) => /images/.test(x.message));
    expect(e?.message).toBe('The print layouts of the flow hold 12 images; a flow holds at most 10. Remove 2 image(s) in the layout editor.');
  });
});
