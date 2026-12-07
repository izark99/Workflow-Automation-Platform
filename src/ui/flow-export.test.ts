import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportFlow } from '../engine/flow-io/export';
import { downloadFlowFile, flowFile } from './flow-export';

const saved = { schemaVersion: 4, nodes: [{ id: 'a', type: 'input_file', settings: { key: 'k' }, position: { x: 1, y: 2 } }], edges: [] };
const canvas = { ...saved, nodes: [...saved.nodes, { id: 'b', type: 'sort', settings: {} }] }; // a step that is not connected

describe('the file of a version', () => {
  it('is what exportFlow gives for the definition that the caller picks', () => {
    expect(flowFile('Monthly timesheet', 3, saved)).toEqual(exportFlow(saved as never, 'Monthly timesheet', 3));
    expect(flowFile('Monthly timesheet', 3, saved).fileName).toBe('Monthly timesheet-v3.flow.json');
  });
  it('exports a draft that is not finished, as it is on the canvas', () => {
    const { text } = flowFile('Draft', 1, canvas);
    expect(JSON.parse(text).nodes).toHaveLength(2);
  });
  it('keeps the schemaVersion of the version', () => {
    expect(JSON.parse(flowFile('Old', 1, { ...saved, schemaVersion: 1 }).text).schemaVersion).toBe(1);
  });
});

describe('downloadFlowFile', () => {
  afterEach(() => vi.restoreAllMocks());
  it('makes a json file in the browser, names it, and returns its name', async () => {
    const urls: Blob[] = [];
    vi.stubGlobal('URL', { createObjectURL: (b: Blob) => (urls.push(b), 'blob:x'), revokeObjectURL: () => {} });
    const clicked: { download: string }[] = [];
    vi.stubGlobal('document', {
      createElement: () => ({ click() { clicked.push(this as never); }, remove() {} }),
      body: { appendChild: () => {} },
    });
    const name = downloadFlowFile('A/B', 2, saved);
    expect(name).toBe('A-B-v2.flow.json');
    expect(clicked[0]!.download).toBe(name);
    expect(urls[0]!.type).toBe('application/json');
    expect(await urls[0]!.text()).toBe(flowFile('A/B', 2, saved).text);
    vi.unstubAllGlobals();
  });
});
