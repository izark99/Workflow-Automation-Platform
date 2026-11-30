import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { FLOW_SCHEMA_VERSION } from '../flow/types';
import type { FlowDefinition } from '../flow/types';
import { runFlow } from '../run';
import { createNodeRunner } from '../runner/node-runner';
import { EngineError, type SqlRunner, type TableData } from '../types';
import { buildOutputFiles } from './export';

// T10.7: an Output step with several sheets writes one sheet for each connection, as several Output steps with one file name do (SPEC 17.2 item 10).
let runner: SqlRunner;
beforeAll(async () => {
  runner = await createNodeRunner();
});
afterAll(async () => {
  await runner.close();
});

const data: TableData = {
  columns: [
    { name: 'Who', type: 'text' },
    { name: 'Hours', type: 'number' },
    { name: 'Code', type: 'text' },
  ],
  rows: [
    ['b', 5, '007'],
    ['a', 12, '12'],
    ['c', 9, 'x'],
    ['d', 20, '3'],
    ['e', 1, '4'],
  ],
};

const base = [
  { id: 'in', type: 'input_file', settings: { key: 'k' } },
  { id: 'f', type: 'filter', settings: { condition: '[Hours] > 8' } },
];
const flowWith = (outputs: unknown[], edges: object[], version: number = FLOW_SCHEMA_VERSION): FlowDefinition =>
  ({ schemaVersion: version, nodes: [...base, ...outputs], edges: [{ source: 'in', target: 'f' }, ...edges] }) as unknown as FlowDefinition;

async function write(flow: FlowDefinition) {
  const result = await runFlow(runner, { flow, effectiveDate: '2026-09-30', inputs: { k: data } });
  try {
    return await buildOutputFiles(result, flow);
  } finally {
    await result.dispose();
  }
}
const cells = (bytes: Uint8Array, sheet: string) => {
  const ws = XLSX.read(bytes, { type: 'array', cellNF: true }).Sheets[sheet]!;
  return Object.fromEntries(Object.entries(ws).filter(([k]) => !k.startsWith('!')).map(([k, v]) => [k, { t: (v as XLSX.CellObject).t, v: (v as XLSX.CellObject).v }]));
};

const sheetsStep = {
  id: 'o',
  type: 'output',
  settings: {
    file: 'R',
    format: 'xlsx',
    sheets: [
      { source: 'f:match', name: 'Over 8', sort: [{ column: 'Hours', direction: 'desc' }], numberLikeText: ['Code'] },
      { source: 'f:nomatch', name: 'Rest', columns: ['Who', 'Hours'] },
      { source: 'in:out', name: 'All' },
    ],
  },
};
const threeEdges = [
  { source: 'f', sourceHandle: 'match', target: 'o', targetHandle: 'in1' },
  { source: 'f', sourceHandle: 'nomatch', target: 'o', targetHandle: 'in2' },
  { source: 'in', target: 'o', targetHandle: 'in3' },
];
const threeSteps = [
  { id: 'o1', type: 'output', settings: { file: 'R', format: 'xlsx', sheet: 'Over 8', sort: [{ column: 'Hours', direction: 'desc' }], numberLikeText: ['Code'] } },
  { id: 'o2', type: 'output', settings: { file: 'R', format: 'xlsx', sheet: 'Rest', columns: ['Who', 'Hours'] } },
  { id: 'o3', type: 'output', settings: { file: 'R', format: 'xlsx', sheet: 'All' } },
];
const threeStepEdges = [
  { source: 'f', sourceHandle: 'match', target: 'o1' },
  { source: 'f', sourceHandle: 'nomatch', target: 'o2' },
  { source: 'in', target: 'o3' },
];

describe('an Output step with three sheets', () => {
  it('writes the sheets in the order of the cards, equal cell by cell to three Output steps with one file name', async () => {
    const one = await write(flowWith([sheetsStep], threeEdges));
    const three = await write(flowWith(threeSteps, threeStepEdges, 5));
    expect(one).toHaveLength(1);
    expect(one[0]!.name).toBe('R.xlsx');
    expect(one[0]!.sheets).toEqual(['Over 8', 'Rest', 'All']);
    expect(three[0]!.sheets).toEqual(['Over 8', 'Rest', 'All']);
    expect(XLSX.read(one[0]!.bytes, { type: 'array' }).SheetNames).toEqual(['Over 8', 'Rest', 'All']);
    for (const name of one[0]!.sheets) expect(cells(one[0]!.bytes, name), name).toEqual(cells(three[0]!.bytes, name));
    // The sort, the columns and the number-like text of each sheet are its own.
    const over = cells(one[0]!.bytes, 'Over 8');
    expect(over.A2).toMatchObject({ v: 'd' });
    expect(over.C2).toMatchObject({ t: 'n', v: 3 });
    expect(Object.keys(cells(one[0]!.bytes, 'Rest')).some((k) => k.startsWith('C'))).toBe(false);
  });
  it('takes the sheets from the connections in the order of the handles, whatever the order of the edges', async () => {
    const shuffled = [threeEdges[2]!, threeEdges[0]!, threeEdges[1]!];
    const files = await write(flowWith([sheetsStep], shuffled));
    expect(files[0]!.sheets).toEqual(['Over 8', 'Rest', 'All']);
    expect(cells(files[0]!.bytes, 'All').A2).toMatchObject({ v: 'b' });
  });
  it('lists the file once, with the number of sheets, and mixes with another Output step of the same file', async () => {
    const extra = { id: 'o9', type: 'output', settings: { file: 'R', format: 'xlsx', sheet: 'Extra' } };
    const files = await write(flowWith([sheetsStep, extra], [...threeEdges, { source: 'in', target: 'o9' }]));
    expect(files).toHaveLength(1);
    expect(files[0]!.sheets).toEqual(['Over 8', 'Rest', 'All', 'Extra']);
  });
});

describe('the old settings', () => {
  it('write the same sheet as a step with one card', async () => {
    const old = await write(flowWith([{ id: 'o', type: 'output', settings: { file: 'R', format: 'xlsx', sheet: 'S', sort: [{ column: 'Hours' }], columns: ['Who', 'Hours'] } }], [{ source: 'in', target: 'o' }], 5));
    const card = await write(flowWith([{ id: 'o', type: 'output', settings: { file: 'R', format: 'xlsx', sheets: [{ source: 'in:out', name: 'S', sort: [{ column: 'Hours' }], columns: ['Who', 'Hours'] }] } }], [{ source: 'in', target: 'o', targetHandle: 'in1' }]));
    expect(cells(card[0]!.bytes, 'S')).toEqual(cells(old[0]!.bytes, 'S'));
    expect(old[0]!.sheets).toEqual(['S']);
  });
  it('an edge on the old handle "in" still feeds the step', async () => {
    const files = await write(flowWith([{ id: 'o', type: 'output', settings: { file: 'R', format: 'xlsx', sheet: 'S' } }], [{ source: 'in', target: 'o', targetHandle: 'in' }], 5));
    expect(files[0]!.sheets).toEqual(['S']);
  });
});

describe('what stops a run', () => {
  const message = async (flow: FlowDefinition): Promise<string> => {
    try {
      await write(flow);
    } catch (e) {
      if (e instanceof EngineError) return e.message;
      throw e;
    }
    return '';
  };
  it('names the sheet that has a column its source does not have', async () => {
    const step = { ...sheetsStep, settings: { ...sheetsStep.settings, sheets: [{ source: 'f:match', name: 'Over 8' }, { source: 'f:nomatch', name: 'Rest', columns: ['Nope'] }, { source: 'in:out', name: 'All' }] } };
    const m = await message(flowWith([step], threeEdges));
    expect(m).toContain('Sheet 2 ("Rest")');
    expect(m).toContain('"Nope"');
  });
  it('names the sheet whose number-like text column is not text', async () => {
    const step = { ...sheetsStep, settings: { ...sheetsStep.settings, sheets: [{ source: 'f:match', name: 'Over 8', numberLikeText: ['Hours'] }, { source: 'f:nomatch', name: 'Rest' }, { source: 'in:out', name: 'All' }] } };
    expect(await message(flowWith([step], threeEdges))).toContain('Sheet 1 ("Over 8")');
  });
  it('refuses two sheets of one name in the workbook, and names them', async () => {
    const step = { ...sheetsStep, settings: { ...sheetsStep.settings, sheets: [{ source: 'f:match', name: 'Same' }, { source: 'f:nomatch', name: 'same' }, { source: 'in:out', name: 'All' }] } };
    expect(await message(flowWith([step], threeEdges))).toContain('Sheet 2 ("same")');
  });
  it('refuses a csv file with two connections', async () => {
    const step = { id: 'o', type: 'output', settings: { file: 'R', format: 'csv' } };
    expect(await message(flowWith([step], [threeEdges[0]!, threeEdges[1]!]))).toMatch(/csv/);
  });
});
