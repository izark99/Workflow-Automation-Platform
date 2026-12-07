import type { NodeType } from '../../flow/types';

/**
 * The registry of the steps for the AI brief (SPEC 20.6 point 1). The brief is built from this, never typed by hand: a test reads the
 * module of each step and fails when a setting that the module reads is missing here or a documented setting is not read, a second
 * test checks every example with `validateFlow`, and a third compares the handles and the settings that take a parameter with
 * `NODE_PORTS` and `bindable.ts`. The text is for a model, so it is English and it is not in the message catalog.
 */

/** How a setting is written in JSON. `list` is a list of names (or of objects, said in `meaning`); `object` is an object. */
export type SettingKind = 'text' | 'number' | 'boolean' | 'choice' | 'list' | 'object' | 'formula';

export interface SettingDoc {
  name: string;
  kind: SettingKind;
  required: boolean;
  /** What the step does when the setting is left out, in words. Undefined when it is required. */
  default?: string;
  meaning: string;
  /** For a `choice`: the allowed values, in the order of the module. */
  allowed?: readonly string[];
  /** The setting may be a parameter, `{"$param": "key"}` (the settings of `bindable.ts`). */
  bindable: boolean;
}

export interface NodeDoc {
  type: NodeType;
  /** The name of the step as the person sees it. */
  title: string;
  description: string;
  /** The handles that take a connection, in order. A variadic step lists none here and says `variadic`. */
  inputs: readonly string[];
  /** The input handles that may stay empty. */
  optionalInputs?: readonly string[];
  /** A step with a list of inputs `in1`, `in2`, ... takes at least this many. */
  variadic?: { min: number };
  outputs: readonly string[];
  settings: readonly SettingDoc[];
  /** One valid example of the settings. */
  example: Readonly<Record<string, unknown>>;
}

const s = (name: string, kind: SettingKind, required: boolean, meaning: string, more: { default?: string; allowed?: readonly string[]; bindable?: boolean } = {}): SettingDoc => ({
  name,
  kind,
  required,
  meaning,
  ...(more.default === undefined ? {} : { default: more.default }),
  ...(more.allowed === undefined ? {} : { allowed: more.allowed }),
  bindable: more.bindable ?? false,
});

const AGGREGATES = ['sum', 'count', 'min', 'max', 'average'] as const;
const SORT_NOTE = 'Each item is {"column": "name"} or {"expression": "formula"}, plus an optional "direction": "asc" (default) or "desc".';

export const NODE_DOCS: Partial<Record<NodeType, NodeDoc>> = {
  input_file: {
    type: 'input_file',
    title: 'Input file',
    description:
      'Reads one xlsx or csv file that the person gives on the Run screen. The first row of the table gives the column names. Every cell is read as text, a number, a date or a yes/no value, and the column takes the type of its values.',
    inputs: [],
    outputs: ['out'],
    settings: [
      s('key', 'text', true, 'The name of the file slot on the Run screen. Each Input step has its own key, and the keys of one flow are different.'),
      s('sheet', 'text', false, 'The name of the sheet to read (xlsx only).', { default: 'the first sheet', bindable: true }),
      s('headerRow', 'number', false, 'The row that holds the column names, counted from 1.', { default: '1', bindable: true }),
      s('skipRows', 'number', false, 'Rows to leave out between the header row and the first row of data, 0 or more.', { default: '0', bindable: true }),
      s('fillDown', 'list', false, 'Column names whose blank cells take the value of the cell above (for merged cells).', { default: 'no column' }),
      s('rowNumberColumn', 'text', false, 'The name of a new column that holds the row number of the row in the file.', { default: 'no column is added', bindable: true }),
      s('firstColumn', 'text', false, 'The first column to read, as a letter (C) or a number (3).', { default: 'A', bindable: true }),
      s('lastColumn', 'text', false, 'The last column to read, as a letter or a number. It is not before the first column.', { default: 'the last column with data', bindable: true }),
      s('stopAt', 'object', false, 'Where the table ends: {"kind": "end"}, {"kind": "blank_rows", "count": 1}, {"kind": "marker", "text": "Total", "match": "contains" | "starts_with" | "equals", "column": "optional name"} or {"kind": "row", "row": 120}.', { default: '{"kind": "end"}' }),
      s('ignoreRows', 'list', false, 'Rows to leave out: a list of {"column": "name", "text": "value"}. A row whose cell in that column equals the text is dropped.', { default: 'no row' }),
      s('dropLastRows', 'number', false, 'A number of rows to drop at the end of the table (a total row), 0 to 1000.', { default: '0' }),
      s('expect', 'list', false, 'The columns to read: a list of column names. Other columns are left out. Do not use it with "exclude".', { default: 'all columns' }),
      s('exclude', 'list', false, 'The columns to leave out: a list of column names. Do not use it with "expect".', { default: 'no column' }),
    ],
    example: { key: 'Timesheet', sheet: 'Sheet1', headerRow: 1 },
  },
  reference_table: {
    type: 'reference_table',
    title: 'Reference table',
    description: 'Reads a reference table that is kept in the app (a list of codes, limits, rates). The version that covers the effective date of the run is used.',
    inputs: [],
    outputs: ['out'],
    settings: [s('table', 'text', true, 'The exact name of the table. Use only the names that the person gave. It cannot be a parameter.')],
    example: { table: 'OT limits' },
  },
  column_mapping: {
    type: 'column_mapping',
    title: 'Column mapping',
    description: 'Renames columns, changes their type, and drops columns. A column that is not listed is kept as it is.',
    inputs: ['in'],
    outputs: ['out'],
    settings: [
      s('columns', 'list', true, 'One row for each source column to change: {"source": "name", "name": "new name", "type": "text" | "number" | "date" | "boolean", "keep": true | false}. Only "source" is required. "keep": false drops the column. A source appears once.'),
    ],
    example: { columns: [{ source: 'Join date', type: 'date' }, { source: 'Full name', name: 'full_name' }] },
  },
  filter: {
    type: 'filter',
    title: 'Filter',
    description: 'Splits the rows by a condition. The rows where the condition is true go to "match"; all other rows (false or blank) go to "nomatch".',
    inputs: ['in'],
    outputs: ['match', 'nomatch'],
    settings: [s('condition', 'formula', true, 'A formula that gives true or false, for example [hours] > 8. Formula syntax is in the section on formulas. Use PARAM("key") to read a run parameter.')],
    example: { condition: '[hours] > 8' },
  },
  formula_column: {
    type: 'formula_column',
    title: 'Formula column',
    description: 'Adds a column whose value is a formula of the other columns of the same row. If the name already exists, the column is replaced.',
    inputs: ['in'],
    outputs: ['out'],
    settings: [
      s('name', 'text', true, 'The name of the new column.', { bindable: true }),
      s('expression', 'formula', true, 'The formula, for example [hours] * [rate]. Use PARAM("key") to read a run parameter.'),
    ],
    example: { name: 'pay', expression: '[hours] * [rate]' },
  },
  lookup_join: {
    type: 'lookup_join',
    title: 'Lookup / Join',
    description: 'For each row of the left input, finds the matching row of a reference table or of another step, and brings columns from it. The row count of the left input does not change, except with onNoMatch "drop".',
    inputs: ['left', 'right'],
    optionalInputs: ['right'],
    outputs: ['out'],
    settings: [
      s('source', 'object', true, 'Where to look: {"kind": "reference", "table": "name"} for a reference table, or {"kind": "node"} to look in the step that is connected to the "right" input.'),
      s('keys', 'list', true, 'The key pairs: a list of {"left": "column of the left input", "right": "column of the source"}. At least one.'),
      s('bring', 'list', true, 'The columns to bring: a list of {"column": "column of the source", "as": "new name"}. "as" is optional. At least one.'),
      s('onNoMatch', 'choice', false, 'What to do with a row that has no match: blank leaves the new columns blank, drop removes the row, fail stops the run.', { default: 'blank', allowed: ['blank', 'drop', 'fail'], bindable: true }),
    ],
    example: { source: { kind: 'reference', table: 'OT limits' }, keys: [{ left: 'kind', right: 'period' }], bring: [{ column: 'limit_hours', as: 'limit' }], onNoMatch: 'blank' },
  },
  group_by: {
    type: 'group_by',
    title: 'Group by',
    description: 'Gives one row for each group of rows that share the same values in the group columns, with aggregated columns. With no group column, the whole table is one group.',
    inputs: ['in'],
    outputs: ['out'],
    settings: [
      s('groupBy', 'list', false, 'The group columns: a list of column names, each once.', { default: 'no group column (one group)' }),
      s('aggregations', 'list', false, `A list of {"fn": ${AGGREGATES.map((a) => `"${a}"`).join(' | ')}, "column": "name", "as": "result name"}. "column" is required except for count. Set at least one group column or one aggregation.`, { default: 'no aggregation' }),
    ],
    example: { groupBy: ['employee_id'], aggregations: [{ fn: 'sum', column: 'hours', as: 'total_hours' }] },
  },
  unpivot: {
    type: 'unpivot',
    title: 'Unpivot',
    description: 'Turns columns into rows: each listed column becomes one row for every input row, with the column name in one column and its value in another.',
    inputs: ['in'],
    outputs: ['out'],
    settings: [
      s('keep', 'list', false, 'Columns that stay as they are on every new row.', { default: 'no column' }),
      s('unpivot', 'list', true, 'The columns to turn into rows. At least one, and none of them is also in "keep".'),
      s('nameColumn', 'text', true, 'The name of the new column that holds the old column name.', { bindable: true }),
      s('valueColumn', 'text', true, 'The name of the new column that holds the value.', { bindable: true }),
      s('skipBlank', 'boolean', false, 'Leave out the rows whose value is blank.', { default: 'false', bindable: true }),
    ],
    example: { keep: ['employee_id'], unpivot: ['1', '2', '3'], nameColumn: 'day', valueColumn: 'value' },
  },
  pivot: {
    type: 'pivot',
    title: 'Pivot',
    description: 'Turns the values of one column into new columns, one for each value, with one row for each combination of the row keys.',
    inputs: ['in'],
    outputs: ['out'],
    settings: [
      s('rowKeys', 'list', false, 'The columns that identify one output row.', { default: 'no key (one row)' }),
      s('columnSource', 'text', true, 'The column whose values become the new columns.'),
      s('value', 'text', false, 'The column to aggregate. Required for every aggregation except count.', { default: 'none (count only)' }),
      s('aggregation', 'choice', true, 'How the values of one cell are combined.', { allowed: AGGREGATES, bindable: true }),
      s('columns', 'object', false, 'Where the new columns come from: {"from": "data"} (the values found in the data) or {"from": "reference", "table": "name", "column": "name"} (the values of a column of a reference table, so every column exists even when no row has it).', { default: '{"from": "data"}' }),
      s('fill', 'number', false, 'The number for a cell with no value, or null to leave it blank.', { default: 'blank', bindable: true }),
      s('namePrefix', 'text', false, 'Text put before each new column name.', { default: 'none', bindable: true }),
      s('nameSuffix', 'text', false, 'Text put after each new column name.', { default: 'none', bindable: true }),
      s('nameCase', 'choice', false, 'The case of the new column names, applied to the value before the prefix and suffix.', { default: 'keep', allowed: ['keep', 'lower', 'upper'], bindable: true }),
    ],
    example: { rowKeys: ['employee_id'], columnSource: 'category', value: 'hours', aggregation: 'sum', columns: { from: 'data' }, nameSuffix: '_hours', nameCase: 'lower' },
  },
  append: {
    type: 'append',
    title: 'Append',
    description: 'Stacks the rows of two or more inputs one under the other.',
    inputs: [],
    variadic: { min: 2 },
    outputs: ['out'],
    settings: [
      s('match', 'choice', false, 'How the columns of the inputs line up: by name (a column that one input lacks is blank) or by position.', { default: 'name', allowed: ['name', 'position'], bindable: true }),
    ],
    example: { match: 'name' },
  },
  output: {
    type: 'output',
    title: 'Output',
    description: 'Writes a result file. One Output step writes one sheet of an xlsx file, or one csv file; with "sheets" it writes several sheets into one xlsx file. Steps with the same "file" write the same file.',
    inputs: [],
    variadic: { min: 1 },
    outputs: [],
    settings: [
      s('file', 'text', false, 'The name of the file, without the extension.', { default: 'Result', bindable: true }),
      s('format', 'choice', false, 'The file format.', { default: 'xlsx', allowed: ['xlsx', 'csv'], bindable: true }),
      s('sheet', 'text', true, 'The sheet name, 1 to 31 characters, without [ ] : * ? / \\ . Needed for xlsx when "sheets" is not used; leave it out for csv, or when "sheets" is used.', { bindable: true }),
      s('columns', 'list', false, 'The columns to write, in this order: a list of column names, each once, at least one.', { default: 'all columns' }),
      s('sort', 'list', false, `The order of the rows. ${SORT_NOTE}`, { default: 'the order of the input' }),
      s('numberLikeText', 'list', false, 'Text columns whose values are numbers or codes with leading zeros, so that they are written as text.', { default: 'no column' }),
      s('sheets', 'list', false, 'Several sheets in one xlsx file: a list of {"name": "sheet name", "source": "step:output", "columns": [...], "sort": [...], "numberLikeText": [...]} (at most 20). Do not use "sheet", "columns", "sort" or "numberLikeText" beside it.', { default: 'one sheet' }),
      s('print', 'object', false, 'The print layout of an xlsx sheet (paper, orientation, headers, signature lines). Leave it out unless the request asks for a printed page.', { default: 'no print layout' }),
    ],
    example: { file: 'Result', format: 'xlsx', sheet: 'Summary', columns: ['employee_id', 'total_hours'], sort: [{ column: 'employee_id' }] },
  },
};

/** The nine types that T13.9 documents. Until then the tests skip exactly these. */
export const NOT_YET_DOCUMENTED: readonly NodeType[] = ['sql', 'sort', 'dedupe', 'top_n', 'split_column', 'clean_text', 'check', 'compare', 'column_list'];
