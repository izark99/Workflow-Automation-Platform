import type { FlowNode, NodeType } from '../flow/types';
import { MORE_CHECKS } from './settings-checks-more';
import { parseCheckSettings } from '../nodes/check';
import { parseCleanSettings } from '../nodes/clean-text';
import { parseCompareSettings } from '../nodes/compare';
import { parseDedupeSettings } from '../nodes/dedupe';
import { parseSortKeys } from '../nodes/sort';
import { checkSqlText } from '../nodes/sql-node';
import { parseSplitSettings } from '../nodes/split-column';
import { parseTopNSettings } from '../nodes/top-n';

/**
 * The checks of the settings of a step that need no data (SPEC 20.3 point 4): the parse that the module of the step runs
 * before it reads a table. Each check is given the settings with any binding already replaced by a stand-in value, and
 * returns the message of the first problem, or undefined.
 *
 * Survey of the 20 modules (T13.3, D173):
 *  - an exported parse that is called here: check, clean_text, compare, dedupe, split_column, top_n, sort (`parseSortKeys`),
 *    sql (`checkSqlText`, with the same two checks that `compile` makes first) and output (`checkOutputNodes`, in read.ts,
 *    because it looks at all Output steps together);
 *  - input_file: `parseInputSettings` of `input/load.ts`, which is exported (the survey first missed it);
 *  - a private parse or an inline check in `compile`, written again in `settings-checks-more.ts` (T13.3b, with a parity
 *    test against the real module): column_mapping, group_by, lookup_join, pivot, unpivot, append, filter, formula_column,
 *    reference_table;
 *  - no settings, so nothing to check: column_list.
 */
export type SettingsCheck = (settings: Record<string, unknown>, node: FlowNode) => { message: string } | undefined;

/** `none`: the type has no settings to check. */
export type SettingsCheckEntry = SettingsCheck | 'none';

/** Runs a parse that throws, and turns its error into a message. */
const fromParse =
  (parse: (settings: Record<string, unknown>, nodeId: string) => unknown): SettingsCheck =>
  (settings, node) => {
    try {
      parse(settings, node.id);
      return undefined;
    } catch (error) {
      return { message: error instanceof Error ? error.message : String(error) };
    }
  };

const sqlCheck: SettingsCheck = (settings, node) => {
  const sql = settings.sql;
  if (typeof sql !== 'string' || sql.trim() === '') {
    return { message: `SQL step "${node.id}": "sql" must be a query. Type a SELECT query in the step settings; the inputs are called in1, in2, ...` };
  }
  const refusal = checkSqlText(sql);
  return refusal ? { message: `SQL step "${node.id}": ${refusal}` } : undefined;
};

export const SETTINGS_CHECKS: Record<NodeType, SettingsCheckEntry> = {
  input_file: MORE_CHECKS.input_file,
  reference_table: MORE_CHECKS.reference_table,
  column_mapping: MORE_CHECKS.column_mapping,
  filter: MORE_CHECKS.filter,
  formula_column: MORE_CHECKS.formula_column,
  lookup_join: MORE_CHECKS.lookup_join,
  group_by: MORE_CHECKS.group_by,
  unpivot: MORE_CHECKS.unpivot,
  pivot: MORE_CHECKS.pivot,
  append: MORE_CHECKS.append,
  // Checked together with the other Output steps in read.ts (`checkOutputNodes`).
  output: 'none',
  sql: sqlCheck,
  sort: fromParse((s, id) => parseSortKeys(s.keys, id, 'Sort')),
  dedupe: fromParse(parseDedupeSettings),
  top_n: fromParse(parseTopNSettings),
  split_column: fromParse(parseSplitSettings),
  clean_text: fromParse(parseCleanSettings),
  check: fromParse(parseCheckSettings),
  compare: fromParse(parseCompareSettings),
  column_list: 'none',
};

