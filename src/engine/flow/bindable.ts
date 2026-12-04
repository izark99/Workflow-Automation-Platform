import { NO_MATCH } from '../nodes/lookup-join';
import { FUNCTIONS as PIVOT_FUNCTIONS } from '../nodes/pivot';
import { DEFAULT_SIGNER_LINE } from '../output/print/settings';
import { bindingPaths, deleteAt, setAt } from './bindings';
import type { NodeType } from './types';

// The settings of each step that can take a parameter (SPEC 13.3 item 2), and the short list of those that cannot.
// A setting is in exactly one of the two lists; `bindable.test.ts` reads the source of every node module and fails for a
// setting that the module reads and that is in neither list, so a new setting cannot be forgotten.

export type BindableType = 'text' | 'number' | 'date' | 'boolean' | 'choice';

export interface BindableSetting {
  name: string;
  type: BindableType;
  /** For `choice`: the fixed choices. A parameter value must be one of them. */
  choices?: readonly string[];
  /** A whole number (for `number`). */
  integer?: boolean;
  /** The smallest value (for `number`). */
  min?: number;
  /** The setting may be left unset; a blank optional parameter then leaves it unset. */
  optional: boolean;
  /**
   * A value that is valid for the setting. A form that holds a bound setting keeps this value in the place of the binding, so
   * that it checks and shows itself as it does with any fixed value, and the binding is put back when it saves.
   */
  placeholder: string | number | boolean;
}

const text = (name: string, optional: boolean, placeholder: string): BindableSetting => ({ name, type: 'text', optional, placeholder });
const whole = (name: string, min: number, placeholder: number): BindableSetting => ({ name, type: 'number', integer: true, min, optional: true, placeholder });
const flag = (name: string): BindableSetting => ({ name, type: 'boolean', optional: true, placeholder: false });
const choice = (name: string, choices: readonly string[], optional: boolean): BindableSetting => ({ name, type: 'choice', choices, optional, placeholder: choices[0] as string });

export const BINDABLE_SETTINGS: Readonly<Record<NodeType, readonly BindableSetting[]>> = {
  input_file: [text('sheet', true, 'Sheet1'), whole('headerRow', 1, 1), whole('skipRows', 0, 0), text('rowNumberColumn', true, 'row_number'), text('firstColumn', true, 'A'), text('lastColumn', true, 'XFD')],
  reference_table: [],
  column_mapping: [],
  filter: [],
  formula_column: [text('name', false, 'New column')],
  lookup_join: [choice('onNoMatch', NO_MATCH, true)],
  group_by: [],
  unpivot: [text('nameColumn', false, 'name'), text('valueColumn', false, 'value'), { name: 'skipBlank', type: 'boolean', optional: true, placeholder: false }],
  pivot: [
    choice('aggregation', PIVOT_FUNCTIONS, false),
    { name: 'fill', type: 'number', optional: true, placeholder: 0 },
    text('namePrefix', true, 'p_'),
    text('nameSuffix', true, '_s'),
    choice('nameCase', ['keep', 'lower', 'upper'], true),
  ],
  append: [choice('match', ['name', 'position'], true)],
  output: [text('file', true, 'Result'), choice('format', ['xlsx', 'csv'], true), text('sheet', false, 'Sheet1')],
  sql: [],
  sort: [],
  dedupe: [choice('keep', ['first', 'last'], true)],
  top_n: [{ name: 'n', type: 'number', integer: true, min: 1, optional: false, placeholder: 10 }, choice('order', ['largest', 'smallest', 'first'], false)],
  split_column: [choice('cut', ['comma', 'semicolon', 'space', 'tab', 'text', 'first_space', 'last_space'], false), text('separator', true, ','), choice('rest', ['last', 'drop'], true), flag('trim'), flag('keepOriginal')],
  clean_text: [flag('trim'), flag('collapse'), flag('nonPrinting'), flag('removeMarks'), choice('caseMode', ['keep', 'upper', 'lower', 'proper'], true), choice('target', ['replace', 'suffix'], true), text('suffix', true, '_clean')],
  check: [flag('stop')],
  compare: [],
  column_list: [],
};

/** Settings that never take a parameter, with the reason. */
export const NOT_BINDABLE_SETTINGS: Readonly<Record<NodeType, Readonly<Record<string, string>>>> = {
  input_file: { key: 'The name of the file slot: the Run screen asks for one file per key before any parameter has a value.', fillDown: 'A list of columns of the data.', stopAt: 'Where to stop: a choice with its own settings.', ignoreRows: 'The rows of a list.', dropLastRows: 'A count of the total rows under the table, found by the analysis of a sample file: it does not change from one run to the next.', expect: 'A list of column names.', exclude: 'A list of column names.' },
  reference_table: { table: 'The name of the table. The flow must name it when it is saved: what a person may read depends on it (SPEC 12.1).' },
  column_mapping: { columns: 'The rows of a grid.' },
  filter: { condition: 'A formula. Use PARAM("key").' },
  formula_column: { expression: 'A formula. Use PARAM("key").' },
  lookup_join: { source: 'A choice of a step or a table with its own settings.', keys: 'The rows of a list of columns.', bring: 'The rows of a list of columns.' },
  group_by: { groupBy: 'A list of columns of the data.', aggregations: 'The rows of a list.' },
  pivot: { rowKeys: 'A list of columns of the data.', columnSource: 'A column of the data.', value: 'A column of the data.', columns: 'Where the new columns come from, with its own settings.' },
  unpivot: { keep: 'A list of columns of the data.', unpivot: 'A list of columns of the data.' },
  append: {},
  output: { columns: 'A list of columns of the data.', numberLikeText: 'A list of columns of the data.', sort: 'The rows of a list.', sheets: 'The sheets are a list of objects: the name and the print fields of each sheet take a parameter (see `sheetBindable`); the source of a sheet does not (SPEC 17.2).', print: 'The print layout is an object: each of its fields takes a parameter (see `printBindable`), and a parameter also reaches a text through the token {param:key} (SPEC 16.1).' },
  sql: { sql: 'SQL. Read parameters from the table params.' },
  sort: { keys: 'The rows of a list: a column or a formula with a direction.' },
  dedupe: { columns: 'A list of columns of the data.' },
  top_n: { by: 'A column or a formula of the data, with its kind.', groupBy: 'A list of columns of the data.' },
  split_column: { column: 'A column of the data.', names: 'A list of new column names.' },
  clean_text: { columns: 'A list of columns of the data.' },
  check: { rules: 'The rows of a list: a name, a formula and a message.' },
  compare: { keys: 'The rows of a list: a key column of each input.', compare: 'A list of columns of the data.' },
  column_list: {},
};

/**
 * The fields of the print layout of an Output step that take a parameter (SPEC 16.1, 13.3): the text boxes only, as in the other forms: the date line,
 * the text of each header line, and the title, line and name of each signer. A blank optional parameter leaves a field unset, which is its default.
 * `print` itself is not a setting that takes a parameter: it is the object that holds these. The switches, the choices and the buttons of the
 * group (paper, orientation, alignment, bold...) are set in the form.
 */
export function printBindable(path: string): BindableSetting | undefined {
  const parts = path.split('.');
  if (parts[0] !== 'print') return undefined;
  if (parts.length === 2) return parts[1] === 'dateLine' ? text(path, true, '') : undefined;
  if (parts.length === 4 && /^\d+$/.test(parts[2]!)) {
    if (parts[1] === 'header' && parts[3] === 'text') return text(path, true, '');
    if (parts[1] === 'signers') {
      if (parts[3] === 'title' || parts[3] === 'name') return text(path, true, '');
      if (parts[3] === 'line') return text(path, true, DEFAULT_SIGNER_LINE);
    }
  }
  return undefined;
}

/**
 * The fields of a sheet of an Output step that take a parameter (SPEC 17.2 item 7): the name, and the text boxes of its print layout
 * (`sheets.N.print.dateLine`, `sheets.N.print.header.M.text`, ...). The source of a sheet, its sort and its columns do not.
 */
export function sheetBindable(path: string): BindableSetting | undefined {
  const parts = path.split('.');
  if (parts[0] !== 'sheets' || parts.length < 3 || !/^\d+$/.test(parts[1]!)) return undefined;
  if (parts.length === 3 && parts[2] === 'name') return text(path, false, 'Sheet1');
  if (parts[2] !== 'print') return undefined;
  const field = printBindable(parts.slice(2).join('.'));
  return field ? { ...field, name: path } : undefined;
}

export function bindableSetting(type: NodeType, name: string): BindableSetting | undefined {
  if (type === 'output' && name.startsWith('print.')) return printBindable(name);
  if (type === 'output' && name.startsWith('sheets.')) return sheetBindable(name);
  return BINDABLE_SETTINGS[type].find((s) => s.name === name);
}

export const isBindable = (type: NodeType, name: string): boolean => bindableSetting(type, name) !== undefined;

/**
 * The definition with every binding replaced by the placeholder of its setting. For checks that read the settings of steps as
 * plain values and know nothing of parameters (the Output steps' sheet names, for example), so that a bound setting is not
 * reported as a wrong value.
 */
export function withBindingPlaceholders<T extends { nodes: { type: NodeType; settings: Record<string, unknown> }[] }>(definition: T): T {
  let changed = false;
  const nodes = definition.nodes.map((node) => {
    const paths = bindingPaths(node.settings);
    if (paths.length === 0) return node;
    let settings = node.settings;
    for (const path of paths) {
      const setting = bindableSetting(node.type, path);
      settings = setting ? setAt(settings, path, setting.placeholder) : deleteAt(settings, path);
    }
    changed = true;
    return { ...node, settings };
  });
  return changed ? { ...definition, nodes } : definition;
}
