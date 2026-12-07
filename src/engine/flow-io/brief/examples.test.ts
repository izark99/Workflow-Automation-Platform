import { describe, expect, it } from 'vitest';
import { FLOW_SCHEMA_VERSION, NODE_TYPES } from '../../flow/types';
import { exportFlow } from '../export';
import { readFlowText } from '../read';
import { EXAMPLE_FLOWS } from './examples';

const context = (names: readonly string[]) => ({ refTableNames: [...names] });

describe('the three example flows of the brief (SPEC 20.6 point 3)', () => {
  it('are three, each with a request and the current schemaVersion', () => {
    expect(EXAMPLE_FLOWS.map((e) => e.id)).toEqual(['small', 'lookup', 'sheets']);
    for (const e of EXAMPLE_FLOWS) {
      expect(e.request.length, e.id).toBeGreaterThan(30);
      expect(e.flow.schemaVersion, e.id).toBe(FLOW_SCHEMA_VERSION);
    }
  });

  for (const example of EXAMPLE_FLOWS) {
    it(`${example.id}: goes through readFlowText with no error and no warning`, () => {
      const result = readFlowText(JSON.stringify({ ...example.flow, name: example.id }), context(example.referenceTables.map((t) => t.name)));
      expect(result.ok, JSON.stringify(result)).toBe(true);
      if (result.ok) expect(result.warnings, example.id).toEqual([]);
    });

    it(`${example.id}: is read in a fence with an introduction, and the file that the export writes reads back the same`, () => {
      const text = `Here is the flow.\n\n\`\`\`json\n${JSON.stringify(example.flow, null, 2)}\n\`\`\`\n\nNothing is missing.`;
      const names = example.referenceTables.map((t) => t.name);
      const fenced = readFlowText(text, context(names));
      expect(fenced.ok, JSON.stringify(fenced)).toBe(true);
      if (!fenced.ok) return;
      const file = exportFlow(fenced.definition, example.id, 1);
      const back = readFlowText(file.text, context(names));
      expect(back.ok).toBe(true);
      // The file carries the name of the flow; the definition that the reader returns does not (the name is a field of the result).
      if (back.ok) expect({ ...back.definition, name: undefined }).toEqual({ ...fenced.definition, name: undefined });
    });

    it(`${example.id}: uses only real step types, with unique ids, and one Output step at the end`, () => {
      const ids = example.flow.nodes.map((n) => n.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const n of example.flow.nodes) expect(NODE_TYPES as readonly string[], n.id).toContain(n.type);
      expect(example.flow.nodes.at(-1)?.type).toBe('output');
    });
  }

  it('together they show a Lookup to a reference table, a formula column, Group by, Pivot and an Output with two sheets', () => {
    const types = new Set(EXAMPLE_FLOWS.flatMap((e) => e.flow.nodes.map((n) => n.type)));
    for (const t of ['input_file', 'filter', 'lookup_join', 'formula_column', 'group_by', 'pivot', 'output']) expect(types.has(t as never), t).toBe(true);
    const sheets = EXAMPLE_FLOWS[2]!.flow.nodes.find((n) => n.type === 'output')!.settings.sheets as unknown[];
    expect(sheets).toHaveLength(2);
  });
});
