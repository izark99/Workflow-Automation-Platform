import { describe, expect, it } from 'vitest';
import type { FlowDefinition } from '../flow/types';
import { exportFlow, flowFileName } from './export';

const base: FlowDefinition = {
  schemaVersion: 2,
  nodes: [{ id: 'a', type: 'formula_column', settings: { z: 1, a: 2 }, position: { x: 1, y: 2 } }],
  edges: [],
  parameters: [{ key: 'p', label: 'P', type: 'text' } as never],
};

describe('exportFlow', () => {
  it('writes the keys in the fixed order, 2 spaces, and a final line break', () => {
    const shuffled = { extra: true, edges: [], nodes: base.nodes, parameters: base.parameters, schemaVersion: 2 } as unknown as FlowDefinition;
    const { text } = exportFlow(shuffled, 'My flow', 3);
    expect(Object.keys(JSON.parse(text))).toEqual(['schemaVersion', 'name', 'parameters', 'nodes', 'edges', 'extra']);
    expect(text.endsWith('}\n')).toBe(true);
    expect(text.split('\n')[1]).toBe('  "schemaVersion": 2,');
  });

  it('gives the same bytes for the same input and does not change the input', () => {
    const copy = JSON.stringify(base);
    const a = exportFlow(base, 'X', 1);
    const b = exportFlow(base, 'X', 1);
    expect(a.text).toBe(b.text);
    expect(JSON.stringify(base)).toBe(copy);
  });

  it('keeps the nested key order and the old schemaVersion', () => {
    const old: FlowDefinition = { schemaVersion: 1, nodes: base.nodes, edges: [] };
    const { text } = exportFlow(old, 'Old', 1);
    const parsed = JSON.parse(text);
    expect(parsed.schemaVersion).toBe(1);
    expect(Object.keys(parsed.nodes[0].settings)).toEqual(['z', 'a']);
  });

  it('adds no parameters key when the definition has none', () => {
    const old: FlowDefinition = { schemaVersion: 1, nodes: [], edges: [] };
    expect('parameters' in JSON.parse(exportFlow(old, 'Old', 1).text)).toBe(false);
  });

  it('sets name to the flow name', () => {
    expect(JSON.parse(exportFlow({ ...base, name: 'other' }, 'Real', 1).text).name).toBe('Real');
  });
});

describe('flowFileName', () => {
  it('adds the version number and the suffix', () => {
    expect(flowFileName('Monthly timesheet', 4)).toBe('Monthly timesheet-v4.flow.json');
  });
  it('keeps Vietnamese marks in NFC', () => {
    const nfd = 'Bảng công'.normalize('NFD');
    const name = flowFileName(nfd, 1);
    expect(name).toBe('Bảng công-v1.flow.json'.normalize('NFC'));
    expect(name).toBe(name.normalize('NFC'));
  });
  it('replaces each illegal character with a dash', () => {
    for (const ch of ['\\', '/', ':', '*', '?', '"', '<', '>', '|', '\u0000', '\u001f', '\u007f']) {
      expect(flowFileName(`a${ch}b`, 1)).toBe('a-b-v1.flow.json');
    }
    expect(flowFileName('say "hi"', 1)).toBe('say -hi--v1.flow.json');
  });
  it('gives flow for an empty name or only spaces', () => {
    expect(flowFileName('', 1)).toBe('flow-v1.flow.json');
    expect(flowFileName('   ', 2)).toBe('flow-v2.flow.json');
  });
  it('cuts to 80 characters without splitting a surrogate pair', () => {
    const name = 'a'.repeat(79) + '😀' + 'tail';
    const out = flowFileName(name, 1);
    expect(out).toBe('a'.repeat(79) + '😀-v1.flow.json');
    expect(Array.from(out.replace('-v1.flow.json', '')).length).toBe(80);
  });
});
