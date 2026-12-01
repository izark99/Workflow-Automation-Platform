import type { FlowDefinition } from '../flow/types';
import { compileStepFormula } from '../formula/node-formula';
import { parsePrintSettings, PrintSettingsError } from '../output/print/settings';
import type { PrintSettings } from '../output/print/settings';
import { quoteIdent } from '../sql';
import { EngineError, type Column } from '../types';
import { requireColumn } from './columns';
import type { NodeModule } from './types';

/** The most sheets that one Output step writes (SPEC 17.2 item 6). */
export const MAX_SHEETS = 20;

/** What one sheet of the file holds: where its table comes from and how it is written. */
export interface SheetSettings {
  /** `stepId:handle` of the step output that the sheet takes its table from. Undefined for the old shape, where the connection says it; empty while a card has none. */
  source: string | undefined;
  /** Sheet name. Undefined for csv. */
  name: string | undefined;
  sort: { column?: string; expression?: string; direction: 'asc' | 'desc' }[];
  /** Columns written in this order. All columns when unset. */
  columns: string[] | undefined;
  /** Text columns whose plain-number values are written as numbers (D27). */
  numberLikeText: string[];
  /** The print layout (SPEC 16.1). Undefined when the sheet has none. */
  print: PrintSettings | undefined;
}

export interface OutputSettings {
  /** Logical name of the output file. Steps with the same name write sheets of one workbook. */
  file: string;
  format: 'xlsx' | 'csv';
  /** `single`: the settings of one sheet at the top (every definition before Phase 10). `sheets`: one card for each connection (schemaVersion 6). */
  shape: 'single' | 'sheets';
  /** The sheets of the step, in the order of the file: one for the old shape, one for each card otherwise. */
  sheets: SheetSettings[];
  /** The fields of the first sheet, for code that still reads one sheet: `sheet` is its name. */
  sheet: string | undefined;
  sort: SheetSettings['sort'];
  columns: string[] | undefined;
  numberLikeText: string[];
  print: PrintSettings | undefined;
}

/** The print layout of the step, or undefined. A message of the layout becomes a message of the step. */
function printOf(raw: unknown, bad: (rule: string) => never): PrintSettings | undefined {
  if (raw === undefined) return undefined;
  try {
    return parsePrintSettings(raw);
  } catch (e) {
    if (e instanceof PrintSettingsError) return bad(e.message);
    throw e;
  }
}

const SHEET_NAME = /^[^[\]:*?/\\]{1,31}$/;
const SHEET_NAME_RULE = 'a sheet name of 1 to 31 characters, without [ ] : * ? / \\ and not starting or ending with an apostrophe';
const OLD_SHEET_KEYS = ['sheet', 'sort', 'columns', 'numberLikeText', 'print'] as const;

/** The sort, columns, number-like text and print layout of one sheet (the same rules for the old shape and a card). */
function parseSheetFields(raw: Record<string, unknown>, bad: (rule: string) => never): Pick<SheetSettings, 'sort' | 'columns' | 'numberLikeText' | 'print'> {
  const names = (v: unknown, what: string): string[] => {
    if (!Array.isArray(v) || v.some((x) => typeof x !== 'string' || x === '')) return bad(`"${what}" must be a list of column names.`);
    return v as string[];
  };
  const sort = (raw.sort ?? []) as unknown;
  if (!Array.isArray(sort)) bad('"sort" must be a list.');
  const parsedSort = (sort as unknown[]).map((s, i) => {
    if (typeof s !== 'object' || s === null || Array.isArray(s)) return bad(`sort ${i + 1} must be an object.`);
    const o = s as Record<string, unknown>;
    if ((o.column === undefined) === (o.expression === undefined)) return bad(`sort ${i + 1} needs either a "column" or an "expression", not both.`);
    if (o.column !== undefined && (typeof o.column !== 'string' || o.column === '')) return bad(`sort ${i + 1} has an empty "column".`);
    if (o.expression !== undefined && (typeof o.expression !== 'string' || o.expression.trim() === '')) return bad(`sort ${i + 1} has an empty "expression".`);
    const direction = o.direction ?? 'asc';
    if (direction !== 'asc' && direction !== 'desc') return bad(`sort ${i + 1} has "direction" ${JSON.stringify(direction)}; use asc or desc.`);
    return { column: o.column as string | undefined, expression: o.expression as string | undefined, direction: direction as 'asc' | 'desc' };
  });
  const columns = raw.columns === undefined ? undefined : names(raw.columns, 'columns');
  if (columns && (columns.length === 0 || new Set(columns).size !== columns.length)) {
    bad('"columns" must list at least one column, each once.');
  }
  return {
    sort: parsedSort,
    columns,
    numberLikeText: raw.numberLikeText === undefined ? [] : names(raw.numberLikeText, 'numberLikeText'),
    print: printOf(raw.print, bad),
  };
}

const validName = (v: unknown): v is string => typeof v === 'string' && SHEET_NAME.test(v) && !/^'|'$/.test(v);

export function parseOutputSettings(raw: Record<string, unknown>, nodeId: string): OutputSettings {
  const fail = (rule: string): never => {
    throw new EngineError('invalid_settings', `Output step "${nodeId}": ${rule} Change it in the step settings.`, nodeId);
  };
  const file = raw.file ?? 'Result';
  if (typeof file !== 'string' || file.trim() === '') fail('"file" must be a non-empty name.');
  const format: unknown = raw.format ?? 'xlsx';
  if (format !== 'xlsx' && format !== 'csv') fail('"format" must be xlsx or csv.');
  let sheets: SheetSettings[];
  let shape: OutputSettings['shape'] = 'single';
  if (raw.sheets === undefined) {
    let name: string | undefined;
    if (format === 'xlsx') {
      if (!validName(raw.sheet)) fail(`"sheet" must be ${SHEET_NAME_RULE}.`);
      name = raw.sheet as string;
    }
    sheets = [{ source: undefined, name, ...parseSheetFields(raw, fail) }];
  } else {
    shape = 'sheets';
    const old = OLD_SHEET_KEYS.filter((k) => raw[k] !== undefined);
    if (old.length > 0) fail(`the settings ${old.map((k) => `"${k}"`).join(', ')} belong to a sheet and cannot be beside "sheets". Move them into a sheet, or remove "sheets".`);
    if (format !== 'xlsx') fail('"sheets" needs the format xlsx: a csv file has one table. Use the format xlsx, or remove "sheets".');
    if (!Array.isArray(raw.sheets)) return fail('"sheets" must be a list of sheets.');
    if (raw.sheets.length === 0) fail('"sheets" must list at least one sheet.');
    if (raw.sheets.length > MAX_SHEETS) fail(`"sheets" lists ${raw.sheets.length} sheets, and a step writes at most ${MAX_SHEETS} sheets. Remove sheets, or use a second Output step with the same file name.`);
    sheets = (raw.sheets as unknown[]).map((card, i) => {
      let label = `Sheet ${i + 1}`;
      const bad = (rule: string): never => fail(`${label}: ${rule}`);
      if (typeof card !== 'object' || card === null || Array.isArray(card)) return bad('a sheet must be an object.');
      const o = card as Record<string, unknown>;
      if (typeof o.name === 'string') label = `Sheet ${i + 1} ("${o.name}")`;
      if (!validName(o.name)) bad(`"name" must be ${SHEET_NAME_RULE}.`);
      const src = o.source;
      if (typeof src !== 'string' || (src !== '' && !/^.+:.+$/.test(src))) bad('"source" must be the step and output that the sheet takes its table from, written as step:output.');
      return { source: src as string, name: o.name as string, ...parseSheetFields(o, bad) };
    });
  }
  const first = sheets[0]!;
  return {
    file: file as string,
    format: format as OutputSettings['format'],
    shape,
    sheets,
    sheet: first.name,
    sort: first.sort,
    columns: first.columns,
    numberLikeText: first.numberLikeText,
    print: first.print,
  };
}

/** Checks all Output steps of a flow together: unique sheet names per workbook, one format per file, one csv step per file. */
export function checkOutputNodes(flow: Pick<FlowDefinition, 'nodes'>): void {
  interface Written {
    step: string;
    /** How a message names the sheet: `the sheet "Rows"` for the old shape, `Sheet 2 ("Rows")` for a card. */
    label: string;
  }
  interface FileEntry {
    format: string;
    sheets: Map<string, Written>;
    steps: string[];
  }
  const files = new Map<string, FileEntry>();
  for (const node of flow.nodes.filter((n) => n.type === 'output')) {
    const s = parseOutputSettings(node.settings, node.id);
    const entry: FileEntry = files.get(s.file) ?? { format: s.format, sheets: new Map(), steps: [] };
    files.set(s.file, entry);
    const fail = (message: string): never => {
      throw new EngineError('invalid_settings', `Output step "${node.id}": ${message}`, node.id);
    };
    if (entry.format !== s.format) {
      fail(`the file "${s.file}" is used with the format ${entry.format} and ${s.format}. Give each format its own file name.`);
    }
    if (s.format === 'csv' && entry.steps.length > 0) {
      fail(`a csv file holds one table, but "${s.file}" has two Output steps ("${entry.steps[0]}" and "${node.id}"). Use xlsx for several sheets, or another file name.`);
    }
    s.sheets.forEach((sheet, i) => {
      if (sheet.name === undefined) return;
      const label = s.shape === 'sheets' ? `Sheet ${i + 1} ("${sheet.name}")` : `the sheet "${sheet.name}"`;
      const key = sheet.name.toLowerCase();
      const other = entry.sheets.get(key);
      if (other !== undefined) {
        const where = other.step === node.id ? 'in the same step' : `that step "${other.step}" writes`;
        fail(`${label} has the same name as ${other.label} ${where} in the file "${s.file}" (sheet names ignore case). Choose another sheet name.`);
      }
      entry.sheets.set(key, { step: node.id, label });
    });
    entry.steps.push(node.id);
  }
}

/** The output handle that holds the table of sheet `index` (0 based): `result` for the first, `result2`, `result3`, ... for the next ones. */
export const sheetHandle = (index: number): string => (index === 0 ? 'result' : `result${index + 1}`);

/** One `OutputSettings` for each sheet of the step, with that sheet's name, sort, columns, number-like text and print layout at the top, as the writer reads them. */
export function sheetSettings(settings: OutputSettings): OutputSettings[] {
  return settings.sheets.map((sheet) => ({ ...settings, sheets: [sheet], sheet: sheet.name, sort: sheet.sort, columns: sheet.columns, numberLikeText: sheet.numberLikeText, print: sheet.print }));
}

/** An error of one sheet of a step that has sheets names the sheet; an error of the old shape is as it was. */
function inSheet<T>(shape: OutputSettings['shape'], n: number, name: string | undefined, fn: () => T): T {
  if (shape === 'single') return fn();
  try {
    return fn();
  } catch (e) {
    if (e instanceof EngineError) {
      throw new EngineError(e.code, `Sheet ${n} ("${name ?? ''}"): ${e.message}`, e.nodeId, e.messageId ? { messageId: e.messageId, params: e.params } : undefined);
    }
    throw e;
  }
}

/**
 * Prepares the table of each sheet of an Output step: optional sort (by columns or by a formula, blanks last, ties in input
 * order) and optional list of columns. The file is built from them by `buildOutputFiles`. The table of the first sheet is `result`
 * (the only one for the old settings), and the next sheets are `result2`, `result3`, ... (`sheetHandle`). See D27.
 */
export const outputNode: NodeModule = {
  type: 'output',
  compile: ({ node, inputs, effectiveDate, parameters }) => {
    const parsed = parseOutputSettings(node.settings, node.id);
    const out: Record<string, { sql: string; columns: Column[] }> = {};
    sheetSettings(parsed).forEach((s, i) => {
      out[sheetHandle(i)] = inSheet(parsed.shape, i + 1, s.sheet, () => {
        // The old handle `in` is `in1` since Phase 10; connection n is the table of sheet n.
        const input = inputs[`in${i + 1}`] ?? (i === 0 ? inputs.in : undefined);
        if (!input) {
          throw new EngineError('invalid_settings', `Output step "${node.id}": there is no connection for this sheet. Connect the step that it takes its table from, or remove the sheet.`, node.id);
        }
        const columns = s.columns ? s.columns.map((c) => requireColumn(input.columns, c, node.id)) : input.columns;
        for (const name of s.numberLikeText) {
          if (requireColumn(columns, name, node.id).type !== 'text') {
            throw new EngineError(
              'invalid_settings',
              `Output step "${node.id}": "numberLikeText" works on a text column, but "${name}" is not text. Remove it from the list.`,
              node.id,
            );
          }
        }
        const order = s.sort.map((k) => {
          const expr =
            k.column !== undefined
              ? quoteIdent(requireColumn(input.columns, k.column, node.id).name)
              : compileStepFormula(k.expression, { columns: input.columns, effectiveDate, parameters }, { id: node.id, label: 'Output', setting: 'sort' }).sql;
          return `${expr} ${k.direction.toUpperCase()} NULLS LAST`;
        });
        order.push('rowid');
        const select = s.columns ? columns.map((c) => quoteIdent(c.name)).join(', ') : '*';
        return { sql: `SELECT ${select} FROM ${quoteIdent(input.relation)} ORDER BY ${order.join(', ')}`, columns };
      });
    });
    return out;
  },
};
