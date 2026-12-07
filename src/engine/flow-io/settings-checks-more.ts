import { parseFormula, FormulaError } from '../formula/parse';
import { parseInputSettings } from '../input/load';
import type { FlowNode } from '../flow/types';
import { EngineError } from '../types';
import type { SettingsCheck } from './settings-checks';

// The checks of the settings of ten step types whose module has no exported parse (T13.3b, D173). Each one says what the module
// says, word for word: a parity test (`settings-checks-more.test.ts`) calls the real `compile` with bad settings and compares.
// They look at the shape of the settings only; whether a column exists is known when the flow runs on a file.

type Parse = (raw: Record<string, unknown>, nodeId: string) => unknown;

const fromParse =
  (parse: Parse): SettingsCheck =>
  (settings, node: FlowNode) => {
    try {
      parse(settings, node.id);
      return undefined;
    } catch (error) {
      return { message: error instanceof Error ? error.message : String(error) };
    }
  };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const invalid = (message: string, nodeId: string): never => {
  throw new EngineError('invalid_settings', message, nodeId);
};
/** The writer of a module's `bad`: `<Step> step "<id>": <rule> Change it in the step settings.` */
const badIn = (step: string, nodeId: string) => (rule: string): never => invalid(`${step} step "${nodeId}": ${rule} Change it in the step settings.`, nodeId);

const COLUMN_TYPES = ['text', 'number', 'date', 'boolean'];
const AGGREGATES = ['sum', 'count', 'min', 'max', 'average'];

const columnMapping: Parse = (raw, nodeId) => {
  const bad = badIn('Column mapping', nodeId);
  if (!Array.isArray(raw.columns)) return bad('"columns" must be a list with one row per source column.');
  const seen = new Set<string>();
  raw.columns.forEach((row: unknown, i: number) => {
    if (!isObject(row)) return bad(`row ${i + 1} must be an object.`);
    if (typeof row.source !== 'string' || row.source === '') return bad(`row ${i + 1} needs the "source" column name.`);
    if (seen.has(row.source)) return bad(`the source column "${row.source}" appears twice.`);
    seen.add(row.source);
    if (row.keep !== undefined && typeof row.keep !== 'boolean') return bad(`"keep" of "${row.source}" must be true or false.`);
    if (row.name !== undefined && (typeof row.name !== 'string' || row.name.trim() === '')) return bad(`the new name of "${row.source}" must be a non-empty text.`);
    if (row.type !== undefined && !COLUMN_TYPES.includes(row.type as string)) return bad(`the type of "${row.source}" must be one of: ${COLUMN_TYPES.join(', ')}.`);
  });
};

const groupBy: Parse = (raw, nodeId) => {
  const bad = badIn('Group by', nodeId);
  const names = (v: unknown, what: string): string[] => {
    if (v === undefined) return [];
    if (!Array.isArray(v) || v.some((x) => typeof x !== 'string' || x === '')) return bad(`"${what}" must be a list of column names.`) as never;
    return v as string[];
  };
  const groups = names(raw.groupBy, 'groupBy');
  if (new Set(groups).size !== groups.length) bad('a group column appears twice.');
  if (raw.aggregations !== undefined && !Array.isArray(raw.aggregations)) bad('"aggregations" must be a list.');
  const aggregations = (raw.aggregations as unknown[] | undefined) ?? [];
  aggregations.forEach((a, i) => {
    if (!isObject(a)) return bad(`aggregation ${i + 1} must be an object.`);
    if (!AGGREGATES.includes(a.fn as string)) return bad(`aggregation ${i + 1} needs "fn" to be one of: ${AGGREGATES.join(', ')}.`);
    if (a.column !== undefined && (typeof a.column !== 'string' || a.column === '')) return bad(`aggregation ${i + 1} has an empty "column".`);
    if (a.fn !== 'count' && a.column === undefined) return bad(`${a.fn as string} (aggregation ${i + 1}) needs a "column".`);
    if (a.as !== undefined && (typeof a.as !== 'string' || a.as === '')) return bad(`aggregation ${i + 1} has an empty "as" name.`);
  });
  if (groups.length === 0 && aggregations.length === 0) bad('set at least one group column or one aggregation.');
};

const lookupJoin: Parse = (raw, nodeId) => {
  const bad = badIn('Lookup', nodeId);
  const text = (v: unknown): v is string => typeof v === 'string' && v !== '';
  const src = raw.source;
  if (!isObject(src) || (src.kind !== 'reference' && src.kind !== 'node')) {
    return bad('"source" must be a reference table ({"kind": "reference", "table": "name"}) or another step ({"kind": "node"}).');
  }
  if (src.kind === 'reference' && !text(src.table)) return bad('the source reference table needs a "table" name.');
  if (!Array.isArray(raw.keys) || raw.keys.length === 0) return bad('"keys" needs at least one pair of key columns.');
  raw.keys.forEach((k: unknown, i: number) => {
    if (!isObject(k) || !text(k.left) || !text(k.right)) bad(`key ${i + 1} needs a "left" and a "right" column name.`);
  });
  if (!Array.isArray(raw.bring) || raw.bring.length === 0) return bad('"bring" needs at least one column to bring.');
  raw.bring.forEach((b: unknown, i: number) => {
    if (!isObject(b) || !text(b.column)) return bad(`column ${i + 1} to bring needs a "column" name.`);
    if (b.as !== undefined && !text(b.as)) return bad(`the new name ("as") of "${b.column}" must be a non-empty text.`);
  });
  const onNoMatch = raw.onNoMatch ?? 'blank';
  if (!['blank', 'drop', 'fail'].includes(onNoMatch as string)) return bad('"onNoMatch" must be one of: blank, drop, fail.');
};

const pivot: Parse = (raw, nodeId) => {
  const bad = badIn('Pivot', nodeId);
  const name = (v: unknown, what: string): string => (typeof v === 'string' && v !== '' ? v : (bad(`"${what}" must be a column name.`) as never));
  if (raw.rowKeys !== undefined && (!Array.isArray(raw.rowKeys) || raw.rowKeys.some((k) => typeof k !== 'string' || k === ''))) {
    bad('"rowKeys" must be a list of column names.');
  }
  if (!AGGREGATES.includes(raw.aggregation as string)) bad(`"aggregation" must be one of: ${AGGREGATES.join(', ')}.`);
  const value = raw.value === undefined ? undefined : name(raw.value, 'value');
  if (raw.aggregation !== 'count' && value === undefined) bad(`${raw.aggregation as string} needs a "value" column.`);
  const c = raw.columns ?? { from: 'data' };
  if (!isObject(c)) return bad('"columns" must say where the new columns come from.');
  if (c.from === 'reference') {
    name(c.table, 'columns.table');
    name(c.column, 'columns.column');
  } else if (c.from !== 'data') return bad('"columns.from" must be "data" or "reference".');
  if (raw.fill !== undefined && raw.fill !== null && typeof raw.fill !== 'number') bad('"fill" must be a number or null.');
  const nameCase = raw.nameCase ?? 'keep';
  if (nameCase !== 'keep' && nameCase !== 'lower' && nameCase !== 'upper') bad('"nameCase" must be keep, lower or upper.');
  for (const k of ['namePrefix', 'nameSuffix']) {
    if (raw[k] !== undefined && typeof raw[k] !== 'string') bad(`"${k}" must be text.`);
  }
  name(raw.columnSource, 'columnSource');
};

const unpivot: Parse = (raw, nodeId) => {
  const bad = badIn('Unpivot', nodeId);
  const list = (v: unknown, what: string): string[] =>
    !Array.isArray(v) || v.some((x) => typeof x !== 'string' || x === '') ? (bad(`"${what}" must be a list of column names.`) as never) : (v as string[]);
  const text = (v: unknown, what: string) => {
    if (typeof v !== 'string' || v.trim() === '') bad(`"${what}" must be a non-empty name.`);
  };
  if (raw.skipBlank !== undefined && typeof raw.skipBlank !== 'boolean') bad('"skipBlank" must be true or false.');
  const keep = list(raw.keep ?? [], 'keep');
  const columns = list(raw.unpivot, 'unpivot');
  if (columns.length === 0) bad('choose at least one column to unpivot.');
  const overlap = columns.find((c) => keep.includes(c));
  if (overlap !== undefined) bad(`the column "${overlap}" is both kept and unpivoted.`);
  text(raw.nameColumn, 'nameColumn');
  text(raw.valueColumn, 'valueColumn');
};

const append: Parse = (raw, nodeId) => {
  const match = raw.match ?? 'name';
  if (match !== 'name' && match !== 'position') invalid(`Append step "${nodeId}": "match" must be one of: name, position. Change it in the step settings.`, nodeId);
};

const referenceTable: Parse = (raw, nodeId) => {
  const name = raw.table;
  if (typeof name !== 'string' || name.trim() === '') {
    invalid(`Reference table step "${nodeId}": "table" must be the name of a reference table. Choose a table in the step settings.`, nodeId);
  }
};

/** A formula setting: written as text, and written in the syntax of section 6. Names, types and arguments are checked on a run. */
const formulaSetting =
  (label: string, setting: string): Parse =>
  (raw, nodeId) => {
    const source = raw[setting];
    if (typeof source !== 'string') {
      invalid(`${label} step "${nodeId}": "${setting}" must be a formula written as text. Type a formula in the step settings.`, nodeId);
      return;
    }
    try {
      parseFormula(source);
    } catch (e) {
      if (e instanceof FormulaError) invalid(`${label} step "${nodeId}", ${setting} (character ${e.position + 1}): ${e.message}`, nodeId);
      throw e;
    }
  };

const filter = formulaSetting('Filter', 'condition');
const formulaColumnFormula = formulaSetting('Formula column', 'expression');
const formulaColumn: Parse = (raw, nodeId) => {
  const name = raw.name;
  if (typeof name !== 'string' || name.trim() === '') {
    invalid(`Formula column step "${nodeId}": "name" must be a non-empty text. Type the name of the new column in the step settings.`, nodeId);
  }
  formulaColumnFormula(raw, nodeId);
};

export const MORE_CHECKS = {
  input_file: fromParse(parseInputSettings),
  reference_table: fromParse(referenceTable),
  column_mapping: fromParse(columnMapping),
  filter: fromParse(filter),
  formula_column: fromParse(formulaColumn),
  lookup_join: fromParse(lookupJoin),
  group_by: fromParse(groupBy),
  unpivot: fromParse(unpivot),
  pivot: fromParse(pivot),
  append: fromParse(append),
} as const satisfies Record<string, SettingsCheck>;
