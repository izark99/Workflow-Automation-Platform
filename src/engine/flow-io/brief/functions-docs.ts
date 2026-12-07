import type { FunctionRegistry } from '../../formula/functions';
import { dateFunctions } from '../../formula/tier1/date';
import { logicFunctions } from '../../formula/tier1/logic';
import { mathFunctions } from '../../formula/tier1/math';
import { textFunctions } from '../../formula/tier1/text';

/**
 * The registry of the formula functions for the AI brief (SPEC 20.6 point 2). The functions, the group of each and the number of its
 * arguments come from the registry of the engine; the description comes from `describe(name)`, which the caller passes (the app passes
 * the English text of its catalog, so the brief never holds a copy of it). The names of the arguments and the example of each function are
 * written here, and the tests hold them to the registry: a function that is missing fails, the number of names is the number of arguments,
 * and every example is compiled by the real compiler.
 */

export type FunctionGroup = 'Logic' | 'Math' | 'Text' | 'Date' | 'Flow';

export interface FunctionEntry {
  name: string;
  group: FunctionGroup;
  /** `NAME(arg, [optional], ...)`: the optional arguments are in square brackets, `...` marks that more may follow. */
  signature: string;
  minArgs: number;
  /** `Infinity` when the function takes any number. */
  maxArgs: number;
  description: string;
  example: string;
}

/**
 * The names of the arguments, in order. For a function that takes any number of arguments the list holds the first `min` names and the
 * signature ends with `...`.
 */
export const ARGUMENT_NAMES: Readonly<Record<string, readonly string[]>> = {
  IF: ['condition', 'value_if_true', 'value_if_false'],
  IFS: ['condition1', 'value1'],
  AND: ['a'],
  OR: ['a'],
  NOT: ['value'],
  IFERROR: ['value', 'value_if_error'],
  SWITCH: ['value', 'match1', 'result1'],
  ISBLANK: ['value'],
  ISNUMBER: ['value'],
  ROUND: ['number', 'digits'],
  ROUNDUP: ['number', 'digits'],
  ROUNDDOWN: ['number', 'digits'],
  INT: ['number'],
  ABS: ['number'],
  MOD: ['number', 'divisor'],
  MIN: ['a'],
  MAX: ['a'],
  CEILING: ['number', 'significance'],
  FLOOR: ['number', 'significance'],
  POWER: ['number', 'power'],
  SQRT: ['number'],
  SUM: ['a'],
  LEFT: ['text', 'count'],
  RIGHT: ['text', 'count'],
  MID: ['text', 'start', 'count'],
  LEN: ['text'],
  TRIM: ['text'],
  UPPER: ['text'],
  LOWER: ['text'],
  PROPER: ['text'],
  CONCAT: ['a'],
  TEXTJOIN: ['separator', 'ignore_empty', 'a'],
  SUBSTITUTE: ['text', 'old', 'new', 'instance'],
  REPLACE: ['text', 'start', 'count', 'new'],
  FIND: ['find', 'within', 'start'],
  SEARCH: ['find', 'within', 'start'],
  TEXT: ['value', 'format'],
  VALUE: ['text'],
  DATE: ['year', 'month', 'day'],
  YEAR: ['date'],
  MONTH: ['date'],
  DAY: ['date'],
  WEEKDAY: ['date', 'type'],
  WEEKNUM: ['date', 'type'],
  ISOWEEKNUM: ['date'],
  EOMONTH: ['date', 'months'],
  EDATE: ['date', 'months'],
  DATEDIF: ['start', 'end', 'unit'],
  DAYS: ['end', 'start'],
  EFFECTIVE_DATE: [],
};

/**
 * One example formula for each function, written for a table with the columns [Hours] (number), [Rate] (number), [Name] (text),
 * [Start] (date), [End] (date) and [Active] (true or false): `EXAMPLE_COLUMNS`.
 */
export const EXAMPLE_COLUMNS = [
  { name: 'Hours', type: 'number' },
  { name: 'Rate', type: 'number' },
  { name: 'Name', type: 'text' },
  { name: 'Start', type: 'date' },
  { name: 'End', type: 'date' },
  { name: 'Active', type: 'boolean' },
] as const;

export const FUNCTION_EXAMPLES: Readonly<Record<string, string>> = {
  IF: 'IF([Hours] > 8, "Over", "OK")',
  IFS: 'IFS([Hours] > 8, "High", [Hours] > 4, "Mid", TRUE, "Low")',
  AND: 'AND([Hours] > 0, [Active])',
  OR: 'OR([Hours] > 8, [Rate] > 100)',
  NOT: 'NOT([Active])',
  IFERROR: 'IFERROR(VALUE([Name]), 0)',
  SWITCH: 'SWITCH([Name], "A", 1, "B", 2, 0)',
  ISBLANK: 'ISBLANK([Start])',
  ISNUMBER: 'ISNUMBER([Hours])',
  ROUND: 'ROUND([Hours] * [Rate], 2)',
  ROUNDUP: 'ROUNDUP([Hours], 0)',
  ROUNDDOWN: 'ROUNDDOWN([Hours], 0)',
  INT: 'INT([Hours])',
  ABS: 'ABS([Hours] - 8)',
  MOD: 'MOD([Hours], 7)',
  MIN: 'MIN([Hours], [Rate])',
  MAX: 'MAX([Hours], [Rate], 0)',
  CEILING: 'CEILING([Hours], 0.5)',
  FLOOR: 'FLOOR([Hours], 0.5)',
  POWER: 'POWER([Hours], 2)',
  SQRT: 'SQRT([Hours])',
  SUM: 'SUM([Hours], [Rate])',
  LEFT: 'LEFT([Name], 3)',
  RIGHT: 'RIGHT([Name], 3)',
  MID: 'MID([Name], 2, 3)',
  LEN: 'LEN([Name])',
  TRIM: 'TRIM([Name])',
  UPPER: 'UPPER([Name])',
  LOWER: 'LOWER([Name])',
  PROPER: 'PROPER([Name])',
  CONCAT: 'CONCAT([Name], "-", [Name])',
  TEXTJOIN: 'TEXTJOIN(", ", TRUE, [Name], "x")',
  SUBSTITUTE: 'SUBSTITUTE([Name], " ", "_")',
  REPLACE: 'REPLACE([Name], 1, 2, "X")',
  FIND: 'FIND("a", [Name])',
  SEARCH: 'SEARCH("a", [Name])',
  TEXT: 'TEXT([Start], "yyyy-mm-dd")',
  VALUE: 'VALUE([Name])',
  DATE: 'DATE(2026, 9, 30)',
  YEAR: 'YEAR([Start])',
  MONTH: 'MONTH([Start])',
  DAY: 'DAY([Start])',
  WEEKDAY: 'WEEKDAY([Start], 2)',
  WEEKNUM: 'WEEKNUM([Start], 2)',
  ISOWEEKNUM: 'ISOWEEKNUM([Start])',
  EOMONTH: 'EOMONTH([Start], 0)',
  EDATE: 'EDATE([Start], 1)',
  DATEDIF: 'DATEDIF([Start], [End], "D")',
  DAYS: 'DAYS([End], [Start])',
  EFFECTIVE_DATE: 'EFFECTIVE_DATE()',
};

/** PARAM is built into the formula compiler (it reads the parameters of the flow), so it is not in the registry. */
export const PARAM_ENTRY = { name: 'PARAM', group: 'Flow' as FunctionGroup, signature: 'PARAM(key)', minArgs: 1, maxArgs: 1, example: 'PARAM("period_end")' } as const;

const GROUPS: ReadonlyArray<readonly [FunctionGroup, FunctionRegistry]> = [
  ['Logic', logicFunctions],
  ['Math', mathFunctions],
  ['Text', textFunctions],
  ['Date', dateFunctions],
];

/** `NAME(a, b, [c], ...)`: the names of `ARGUMENT_NAMES`, the arguments after the first `min` in square brackets. */
export function signatureOf(name: string, min: number, max: number): string {
  const names = ARGUMENT_NAMES[name] ?? [];
  const parts = names.map((n, i) => (i >= min ? `[${n}]` : n));
  if (max === Infinity) parts.push('...');
  return `${name}(${parts.join(', ')})`;
}

/** Every function of the registry, in the order of its groups, then `PARAM`. The description of each comes from `describe`. */
export function buildFunctionDocs(describe: (name: string) => string): FunctionEntry[] {
  const entries: FunctionEntry[] = [];
  for (const [group, registry] of GROUPS) {
    for (const [name, spec] of Object.entries(registry)) {
      entries.push({
        name,
        group,
        signature: signatureOf(name, spec.min, spec.max),
        minArgs: spec.min,
        maxArgs: spec.max,
        description: describe(name),
        example: FUNCTION_EXAMPLES[name] ?? '',
      });
    }
  }
  entries.push({ ...PARAM_ENTRY, description: describe('PARAM') });
  return entries;
}

/** The syntax of the formulas, as text for the brief (SPEC section 6). */
export const FORMULA_SYNTAX: readonly string[] = [
  'A formula works on one row. It uses Excel function names. There are no cell references such as A1 or B2:B10.',
  'A column is written in square brackets, exactly as its name is spelled: [OT hours]. A name with a closing bracket writes it twice: [a]]b].',
  'Text is written in double quotes: "Over". A double quote inside text is written twice: "say ""hi""".',
  'A number is written with a dot for decimals: 0.5. TRUE and FALSE are the yes/no values. A date is made with DATE(year, month, day); text is not a date.',
  'Operators, from the loosest to the tightest: comparison (= <> < <= > >=), then & (join text), then + and -, then * and /, then ^ (power). Parentheses group. A comparison needs two values of the same type.',
  'Text comparison does not care about letter case. A blank cell counts as 0 in a number formula, as empty text in a text formula and as FALSE in a yes/no formula; a blank date stays blank. Use ISBLANK to test for a blank.',
  'Convert on purpose: VALUE(text) makes a number from text, TEXT(value, format) makes text from a number or a date. Dates count in days: date + 7 is a week later and date - date is a number of days.',
  'EFFECTIVE_DATE() is the effective date of the run. Use it where Excel uses TODAY, so that a run for a past month gives the same result every time. PARAM("key") is the value of a parameter of the flow.',
  'Not supported: VLOOKUP, XLOOKUP, INDEX, MATCH (use the Lookup / Join step), FILTER, SORT, UNIQUE (use the Filter, Sort and Group by steps), OFFSET, INDIRECT, and any function that needs a cell address.',
];
