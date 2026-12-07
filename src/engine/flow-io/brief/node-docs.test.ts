import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BINDABLE_SETTINGS, NOT_BINDABLE_SETTINGS } from '../../flow/bindable';
import { NODE_PORTS, NODE_TYPES, type NodeType } from '../../flow/types';
import { validateFlow } from '../../flow/validate';
import { SETTINGS_CHECKS } from '../settings-checks';
import { NODE_DOCS } from './node-docs';

const read = (path: string): string => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');

/** The module (and the part of it) that reads the settings of each step type: the method of `bindable.test.ts`. */
const SOURCES: Record<NodeType, { file: string; from?: string; to?: string }> = {
  input_file: { file: 'engine/input/load.ts', from: 'export function parseInputSettings', to: 'const MIDNIGHT' },
  reference_table: { file: 'engine/nodes/reference-table.ts' },
  column_mapping: { file: 'engine/nodes/column-mapping.ts' },
  filter: { file: 'engine/nodes/filter.ts' },
  formula_column: { file: 'engine/nodes/formula-column.ts' },
  lookup_join: { file: 'engine/nodes/lookup-join.ts' },
  group_by: { file: 'engine/nodes/group-by.ts' },
  unpivot: { file: 'engine/nodes/unpivot.ts' },
  pivot: { file: 'engine/nodes/pivot.ts' },
  append: { file: 'engine/nodes/append.ts' },
  output: { file: 'engine/nodes/output.ts' },
  sql: { file: 'engine/nodes/sql-node.ts' },
  sort: { file: 'engine/nodes/sort.ts' },
  dedupe: { file: 'engine/nodes/dedupe.ts' },
  top_n: { file: 'engine/nodes/top-n.ts' },
  split_column: { file: 'engine/nodes/split-column.ts' },
  clean_text: { file: 'engine/nodes/clean-text.ts' },
  check: { file: 'engine/nodes/check.ts' },
  compare: { file: 'engine/nodes/compare.ts' },
  column_list: { file: 'engine/nodes/column-list.ts' },
};

function settingsRead(type: NodeType): string[] {
  const src = SOURCES[type];
  let code = read(src.file);
  if (src.from) code = code.slice(code.indexOf(src.from), code.indexOf(src.to!));
  const names = new Set<string>();
  for (const m of code.matchAll(/\b(?:raw|settings)\.(\w+)/g)) names.add(m[1]!);
  for (const m of code.matchAll(/\braw\['(\w+)'\]/g)) names.add(m[1]!);
  for (const m of code.matchAll(/\b(?:int|text)\('(\w+)'/g)) names.add(m[1]!);
  return [...names].sort();
}

const documented = NODE_TYPES;

describe('the registry of the steps (SPEC 20.6 point 1)', () => {
  it('has an entry for each of the 20 step types', () => {
    expect(documented).toHaveLength(20);
    for (const type of documented) expect(NODE_DOCS[type]?.type, type).toBe(type);
  });

  describe('test 1: the settings that the module reads are the documented ones', () => {
    for (const type of documented) {
      it(type, () => {
        const names = NODE_DOCS[type]!.settings.map((x) => x.name);
        expect(new Set(names).size, 'a name is documented twice').toBe(names.length);
        expect([...names].sort()).toEqual(settingsRead(type));
      });
    }
  });

  describe('test 2: every example is accepted', () => {
    /** A one-step flow: the step under test, fed by Input steps for the inputs that it needs. */
    const oneStepFlow = (type: NodeType, settings: Record<string, unknown>) => {
      const ports = NODE_PORTS[type].inputs;
      const handles = ports.kind === 'fixed' ? ports.handles.filter((h) => h.required).map((h) => h.name) : Array.from({ length: ports.min }, (_, i) => `in${i + 1}`);
      const nodes: Array<{ id: string; type: string; settings: Record<string, unknown> }> = [{ id: 'step', type, settings }];
      const edges: Array<{ source: string; target: string; targetHandle: string }> = [];
      handles.forEach((handle, i) => {
        nodes.push({ id: `src${i}`, type: 'input_file', settings: { key: `file${i}` } });
        edges.push({ source: `src${i}`, target: 'step', targetHandle: handle });
      });
      return { schemaVersion: 7, nodes, edges };
    };
    for (const type of documented) {
      it(type, () => {
        const flow = oneStepFlow(type, NODE_DOCS[type]!.example as Record<string, unknown>);
        const result = validateFlow(flow);
        expect(result.ok, JSON.stringify(result)).toBe(true);
        const check = SETTINGS_CHECKS[type];
        if (typeof check === 'function') expect(check(NODE_DOCS[type]!.example as Record<string, unknown>, flow.nodes[0] as never)).toBeUndefined();
      });
    }
  });

  describe('test 3: the handles and the settings that take a parameter match the code', () => {
    for (const type of documented) {
      it(type, () => {
        const doc = NODE_DOCS[type]!;
        const ports = NODE_PORTS[type];
        expect([...doc.outputs]).toEqual([...ports.outputs]);
        if (ports.inputs.kind === 'fixed') {
          expect(doc.variadic).toBeUndefined();
          expect([...doc.inputs]).toEqual(ports.inputs.handles.map((h) => h.name));
          expect([...(doc.optionalInputs ?? [])]).toEqual(ports.inputs.handles.filter((h) => !h.required).map((h) => h.name));
        } else {
          expect(doc.inputs).toEqual([]);
          expect(doc.variadic).toEqual({ min: ports.inputs.min });
        }
        const bindable = BINDABLE_SETTINGS[type];
        expect(doc.settings.filter((x) => x.bindable).map((x) => x.name).sort()).toEqual(bindable.map((b) => b.name).sort());
        for (const b of bindable) {
          const setting = doc.settings.find((x) => x.name === b.name)!;
          // The form of the app may insist on a value that the module fills in when it is left out (a default): that is documented as optional with its default.
          if (b.optional) expect(setting.required, `${type}.${b.name} required`).toBe(false);
          else if (setting.required) expect(setting.default, `${type}.${b.name}`).toBeUndefined();
          else expect(setting.default, `${type}.${b.name} has a default`).toBeDefined();
          if (b.type === 'choice') expect([...(setting.allowed ?? [])], `${type}.${b.name}`).toEqual([...(b.choices ?? [])]);
        }
        for (const name of Object.keys(NOT_BINDABLE_SETTINGS[type])) expect(doc.settings.find((x) => x.name === name)?.bindable, `${type}.${name}`).toBe(false);
      });
    }
  });

  it('every entry says what it is: a description, a meaning for each setting, a default for each optional one, choices for a choice', () => {
    for (const type of documented) {
      const doc = NODE_DOCS[type]!;
      expect(doc.description.length, type).toBeGreaterThan(20);
      for (const x of doc.settings) {
        expect(x.meaning.length, `${type}.${x.name}`).toBeGreaterThan(5);
        if (!x.required) expect(x.default ?? x.meaning, `${type}.${x.name}`).not.toBe('');
        if (x.kind === 'choice') expect(x.allowed?.length, `${type}.${x.name}`).toBeGreaterThan(0);
        else expect(x.allowed, `${type}.${x.name}`).toBeUndefined();
      }
    }
  });
});
