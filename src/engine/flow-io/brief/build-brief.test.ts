import { describe, expect, expectTypeOf, it } from 'vitest';
import { BINDABLE_SETTINGS } from '../../flow/bindable';
import { FLOW_SCHEMA_VERSION, NODE_PORTS, NODE_TYPES } from '../../flow/types';
import { defaultFunctions } from '../../formula/tier1';
import { readFlowText } from '../read';
import type { FlowReadError } from '../read';
import { BRIEF_SECTIONS, MAX_BRIEF_CHARACTERS, REPAIR_ERROR_LIMIT, buildBrief, buildRepairText } from './build-brief';
import type { BriefFile, BriefInput, BriefReferenceTable } from './build-brief';
import { EXAMPLE_FLOWS } from './examples';

const descriptions: Record<string, string> = Object.fromEntries([...Object.keys(defaultFunctions), 'PARAM'].map((n) => [n, `What ${n} does.`]));
const empty: BriefInput = { request: 'Keep the rows with Hours over 8.', files: [], refTables: [], functionDescriptions: descriptions };
const withContext: BriefInput = {
  ...empty,
  files: [{ label: 'Giờ công "tháng 9"', sheet: 'Sheet 1', headerRow: 3, columns: ['Mã NV', 'Họ và tên', 'He said "hi"', 'OT [giờ]'] }],
  refTables: [
    { name: 'Hạn mức OT', description: 'Limits per period', columns: ['period', 'limit_hours'] },
    { name: 'Secret table', description: 'Not readable', },
  ],
};

describe('buildBrief (SPEC 20.5)', () => {
  const brief = buildBrief(empty);

  it('has the ten sections in order', () => {
    const positions = BRIEF_SECTIONS.map((title, i) => brief.indexOf(`## ${i + 1}. ${title}\n`));
    expect(positions.every((p) => p >= 0), JSON.stringify(positions)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(BRIEF_SECTIONS).toHaveLength(10);
  });

  it('puts the request last and verbatim, even when it looks like a heading', () => {
    const request = '## 3. The steps\n  Keep "rows" — Việt Nam\n\nand more   spaces  ';
    const text = buildBrief({ ...empty, request });
    expect(text.endsWith(`${request}\n`)).toBe(true);
  });

  it('names every step type and every function, with the handles of NODE_PORTS', () => {
    for (const type of NODE_TYPES) {
      expect(brief, type).toContain(`### \`${type}\``);
      const ports = NODE_PORTS[type];
      for (const h of ports.outputs) expect(brief, `${type} ${h}`).toContain(`\`${h}\``);
      if (ports.inputs.kind === 'fixed') for (const h of ports.inputs.handles) expect(brief, `${type} ${h.name}`).toContain(`\`${h.name}\``);
      else expect(brief, type).toContain('`in1`');
    }
    for (const name of [...Object.keys(defaultFunctions), 'PARAM']) expect(brief, name).toContain(`\`${name}(`);
    for (const name of [...Object.keys(defaultFunctions), 'PARAM']) expect(brief, name).toContain(`What ${name} does.`);
  });

  it('states the current schemaVersion, and lists the settings that take a parameter', () => {
    expect(brief).toContain(`"schemaVersion": ${FLOW_SCHEMA_VERSION}`);
    for (const type of NODE_TYPES) for (const s of BINDABLE_SETTINGS[type]) expect(brief, `${type}.${s.name}`).toContain(`\`${s.name}\``);
    expect(brief).toContain('{"$param": "key"}');
  });

  it('holds the three examples with their requests, each as JSON that parses', () => {
    for (const e of EXAMPLE_FLOWS) {
      expect(brief).toContain(e.request);
      expect(brief).toContain(JSON.stringify(e.flow, null, 2));
    }
    expect(brief.match(/^```json$/gm)?.length).toBe(3);
  });

  it('holds at most 60,000 characters with no context, and says no more than the request when there is no context', () => {
    expect(brief.length).toBeLessThanOrEqual(MAX_BRIEF_CHARACTERS);
    expect(brief).toContain('The person gave no file.');
    expect(brief).toContain('These are the only facts about the data. Do not assume other columns.');
  });

  it('is deterministic: the same input gives the same text', () => {
    expect(buildBrief(withContext)).toBe(buildBrief(structuredClone(withContext)));
    expect(buildBrief(empty)).toBe(brief);
  });

  it('gives the context as it was given, a column with a quote or Vietnamese marks included, and nothing else', () => {
    const text = buildBrief(withContext);
    const context = text.slice(text.indexOf('## 9.'), text.indexOf('## 10.'));
    expect(context).toContain('["Mã NV","Họ và tên","He said \\"hi\\"","OT [giờ]"]');
    expect(context).toContain('"Giờ công \\"tháng 9\\""');
    expect(context).toContain('header row: 3');
    expect(context).toContain('"Hạn mức OT"');
    expect(context).toContain('["period","limit_hours"]');
    expect(context).toContain('Table "Secret table"');
    expect(context).toContain('The columns are not given.');
    expect(context).toContain('Do not assume other columns.');
  });

  it('the example flows in the brief read without an error', () => {
    for (const e of EXAMPLE_FLOWS) expect(readFlowText(JSON.stringify(e.flow), { refTableNames: e.referenceTables.map((t) => t.name) }).ok).toBe(true);
  });

  it('the input has no place for a row: a file is a label, a sheet, a header row and column names', () => {
    expectTypeOf<BriefFile>().toEqualTypeOf<{ label: string; sheet: string; headerRow: number; columns: readonly string[] }>();
    expectTypeOf<BriefReferenceTable>().toEqualTypeOf<{ name: string; description: string; columns?: readonly string[] }>();
    expectTypeOf<BriefInput>().toEqualTypeOf<{ request: string; files: readonly BriefFile[]; refTables: readonly BriefReferenceTable[]; functionDescriptions: Readonly<Record<string, string>> }>();
  });

  it('measures its length (written in the log of T13.12)', () => {
    console.info(`brief length with no context: ${brief.length} characters, ${brief.split('\n').length} lines`);
    expect(brief.length).toBeGreaterThan(10_000);
  });
});

describe('buildRepairText (SPEC 20.7 point 4)', () => {
  const errors: FlowReadError[] = [
    { step: { id: 'f1', label: 'Keep long days' }, setting: 'condition', message: 'Filter step "f1": the formula has a column that does not exist. Use one of: Hours.' },
    { message: 'The flow has no "edges" list. Add "edges" as an array.' },
    { message: 'Not valid JSON.', line: 4, column: 9 },
  ];

  it('lists each error with its step, setting and place, and asks for the complete corrected JSON', () => {
    const text = buildRepairText(errors);
    expect(text).toContain('has 3 problems');
    expect(text).toContain('1. step "f1" (Keep long days), setting "condition": Filter step "f1"');
    expect(text).toContain('2. The flow has no "edges" list.');
    expect(text).toContain('3. line 4, column 9: Not valid JSON.');
    expect(text).toContain('complete corrected flow');
    expect(text).toContain('one JSON object in one ```json block');
  });

  it('says "problem" for one error, and counts the errors that it does not list', () => {
    expect(buildRepairText(errors.slice(0, 1))).toContain('has 1 problem.');
    const many = Array.from({ length: REPAIR_ERROR_LIMIT + 7 }, (_, i): FlowReadError => ({ message: `Error ${i + 1}.` }));
    const text = buildRepairText(many);
    expect(text).toContain(`... and 7 more.`);
    expect(text).not.toContain(`${REPAIR_ERROR_LIMIT + 1}. Error`);
  });

  it('is deterministic', () => {
    expect(buildRepairText(errors)).toBe(buildRepairText([...errors]));
  });
});
