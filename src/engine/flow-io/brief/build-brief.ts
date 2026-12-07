import { BINDABLE_SETTINGS } from '../../flow/bindable';
import { PARAMETER_TYPES } from '../../flow/parameters';
import { FLOW_SCHEMA_VERSION, NODE_TYPES } from '../../flow/types';
import type { FlowReadError } from '../read';
import { EXAMPLE_FLOWS } from './examples';
import { FORMULA_SYNTAX, buildFunctionDocs } from './functions-docs';
import { NODE_DOCS } from './node-docs';
import type { NodeDoc, SettingDoc } from './node-docs';

/**
 * The brief for an AI (SPEC 20.5): one Markdown document in English that a person copies into any chat so that the AI can write a flow for
 * the app. It is built from the registries of the code (`node-docs.ts`, `functions-docs.ts`, `examples.ts`, `NODE_PORTS`, `bindable.ts`), so
 * it cannot fall behind the app. Pure and deterministic. It is a document for a model, not a text of the app, so it is not in the catalog.
 *
 * The input has no place for a row of data: a file is a label, a sheet, a header row and column names, and nothing else.
 */

export interface BriefFile {
  /** What the AI calls the file; it defaults to the name of the file without its extension and the person can edit it. */
  label: string;
  sheet: string;
  headerRow: number;
  /** The names of the columns, as the file spells them. */
  columns: readonly string[];
}

export interface BriefReferenceTable {
  name: string;
  description: string;
  /** The columns, only when the person may read the table. */
  columns?: readonly string[];
}

export interface BriefInput {
  /** The text that the person typed, kept verbatim and put last. */
  request: string;
  files: readonly BriefFile[];
  refTables: readonly BriefReferenceTable[];
  /** The English description of each formula function, by name. The app passes the text of its catalog. */
  functionDescriptions: Readonly<Record<string, string>>;
}

/** The titles of the ten sections, in order. */
export const BRIEF_SECTIONS = [
  'Your job and how to answer',
  'The file format',
  'The steps',
  'Formulas',
  'Parameters and bindings',
  'Habits that make a flow work',
  'Examples',
  'Check before answering',
  "The person's context",
  'The request',
] as const;

/** The most characters that the brief holds with all steps and examples and no context (SPEC 20.5 point 3). */
export const MAX_BRIEF_CHARACTERS = 60_000;

const heading = (n: number): string => `## ${n}. ${BRIEF_SECTIONS[n - 1]}`;
const cell = (text: string): string => text.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const json = (value: unknown): string => JSON.stringify(value);

function settingsTable(doc: NodeDoc): string {
  if (doc.settings.length === 0) return 'This step has no settings. Use `"settings": {}`.';
  const rows = doc.settings.map((s: SettingDoc) => {
    const allowed = s.allowed ? ` Allowed: ${s.allowed.map((a) => `\`${a}\``).join(', ')}.` : '';
    const param = s.bindable ? ' Can be a parameter.' : '';
    return `| \`${s.name}\` | ${s.kind} | ${s.required ? 'yes' : 'no'} | ${cell(s.default ?? '')} | ${cell(`${s.meaning}${allowed}${param}`)} |`;
  });
  return ['| Setting | Type | Required | If left out | Meaning |', '| --- | --- | --- | --- | --- |', ...rows].join('\n');
}

function handlesLine(doc: NodeDoc): string {
  const inputs = doc.variadic
    ? `inputs \`in1\`, \`in2\`, ... (at least ${doc.variadic.min}; one connection for each, and a step with one input connects it to \`in1\`)`
    : doc.inputs.length === 0
      ? 'no input'
      : `inputs ${doc.inputs.map((h) => `\`${h}\`${doc.optionalInputs?.includes(h) ? ' (optional)' : ''}`).join(', ')}`;
  const outputs = doc.outputs.length === 0 ? 'no output' : `output${doc.outputs.length > 1 ? 's' : ''} ${doc.outputs.map((h) => `\`${h}\``).join(', ')}`;
  return `${inputs}; ${outputs}`;
}

function stepsSection(): string {
  const parts = NODE_TYPES.map((type) => {
    const doc = NODE_DOCS[type];
    return [`### \`${type}\` (${doc.title})`, doc.description, `Handles: ${handlesLine(doc)}.`, settingsTable(doc), `Example settings: \`${json(doc.example)}\``].join('\n\n');
  });
  return parts.join('\n\n');
}

function formulasSection(input: BriefInput): string {
  const docs = buildFunctionDocs((name) => input.functionDescriptions[name] ?? '');
  const lines = docs.map((d) => `- \`${d.signature}\`: ${d.description} Example: \`${d.example}\``);
  return [FORMULA_SYNTAX.map((l) => `- ${l}`).join('\n'), '### The functions', lines.join('\n')].join('\n\n');
}

function parametersSection(): string {
  const bindable = NODE_TYPES.filter((t) => BINDABLE_SETTINGS[t].length > 0).map((t) => `- \`${t}\`: ${BINDABLE_SETTINGS[t].map((s) => `\`${s.name}\``).join(', ')}`);
  return [
    `A flow may have parameters: values that the person gives on the Run screen. They are a list at the top of the flow, \`"parameters": [...]\`. Each is \`{"key": "period", "label": "Period", "type": "date", "required": true}\` with a type of ${PARAMETER_TYPES.map((t) => `\`${t}\``).join(', ')}, and optionally \`default\`, \`options\` (for a \`list\`: the fixed choices) and \`help\`. A key is letters, digits and underscores, starts with a letter or an underscore, and is unique.`,
    'A formula reads a parameter with `PARAM("key")`. A setting that takes a single value (not a column, not a list, not a formula) can be bound to a parameter by writing `{"$param": "key"}` in place of the value. A parameter of the type `list` fits a text setting; for a choice the value must be one of its choices.',
    'The settings that can be bound:',
    bindable.join('\n'),
    'The text boxes of an Output print layout (`print.dateLine`, `print.header.N.text`, the title, line and name of a signer) can be bound too, and so can the name of a sheet. Use a parameter only when the request asks for a value that changes from run to run.',
  ].join('\n\n');
}

const HABITS = [
  'A column that a step uses must exist in the step before it. Column names are case sensitive and are written exactly as the file spells them. A step that adds a column (Formula column, Lookup / Join, Group by, Pivot) changes the columns for the steps after it.',
  'An Input file step gets a `key`: the name of the file on the Run screen. Two Input steps never share a key. Take the key from the name of the file that the person gave.',
  'A flow ends in an Output step. Everything that the person should get is connected to an Output step.',
  'A reference table is named exactly as the person gave it. Use only the tables that are listed in the context. Never invent a reference table.',
  'Dates are ISO text in data (`2026-09-30`). A column of dates is a date, not text.',
  'Do not write data values into the flow, except constants that the request needs (a limit, a code, a threshold). Never copy rows.',
  'Use the SQL step only when no other step can do the work. Prefer Filter, Formula column, Lookup / Join, Group by, Pivot and the other steps: the person can read and change them.',
  'Give every step a short `label` in the language of the request, and an `id` that is unique, short, and made of letters, digits and underscores.',
];

const CHECKLIST = [
  'The answer is one JSON object in one ```json block, and it is valid JSON (double quotes, no comments, no trailing commas).',
  'Every `id` is unique, and every edge ends at a step that exists, on a handle that the step has.',
  'Every column that a step uses exists in the step before it, spelled exactly.',
  'Every required setting of every step is set, and every choice is one of its allowed values.',
  'Every Input step has its own `key`, and the flow ends in an Output step.',
  'No step type, setting or function that is not in this document.',
  'There is no `position` and no `name` in the flow.',
];

function examplesSection(): string {
  return EXAMPLE_FLOWS.map((e, i) => {
    const tables = e.referenceTables.length > 0 ? `\nReference tables it reads: ${e.referenceTables.map((t) => `"${t.name}" (columns ${json(t.columns)})`).join(', ')}.\n` : '';
    return [`### Example ${i + 1}`, `Request: "${e.request}"`, tables, '```json', JSON.stringify(e.flow, null, 2), '```'].filter((x) => x !== '').join('\n');
  }).join('\n\n');
}

function contextSection(input: BriefInput): string {
  const lines: string[] = [];
  if (input.files.length === 0) lines.push('The person gave no file. Use the names of the columns that the request names, and write the key of each Input step from the request.');
  input.files.forEach((f, i) => {
    lines.push(
      `### File ${i + 1}: ${json(f.label)}`,
      `- Input step \`key\`: ${json(f.label)}`,
      `- Sheet: ${json(f.sheet)}, header row: ${f.headerRow}`,
      `- Columns (${f.columns.length}): ${json(f.columns)}`,
    );
  });
  if (input.refTables.length > 0) {
    lines.push('### Reference tables');
    for (const t of input.refTables) {
      lines.push(`- Table ${json(t.name)}: ${t.description === '' ? '(no description)' : json(t.description)}. ${t.columns ? `Columns (${t.columns.length}): ${json(t.columns)}` : 'The columns are not given.'}`);
    }
  }
  lines.push('', 'These are the only facts about the data. Do not assume other columns.');
  return lines.join('\n');
}

/** The brief, as one Markdown text. */
export function buildBrief(input: BriefInput): string {
  const sections = [
    `# Write a flow for the Data Flow app\n\n${heading(1)}`,
    [
      'You write one flow for the Data Flow app, a program that reads xlsx and csv files, changes the tables with steps, and writes an xlsx or csv file. All of the work is done by the steps in this document.',
      '- Answer with one JSON object in one ```json block. The object is the flow, and nothing else is in the block.',
      '- If something in the request cannot be built with these steps, build the closest flow and say in a short note after the block what is missing. Do not put the note in the JSON.',
      '- Never invent a step type, a setting, a handle or a function. Use only what this document lists.',
      '- Write the `label` of each step in the language of the request.',
    ].join('\n'),
    heading(2),
    [
      `The flow is a JSON object with \`"schemaVersion": ${FLOW_SCHEMA_VERSION}\`, an optional \`"parameters"\` list (see section 5), \`"nodes"\` and \`"edges"\`.`,
      '- A node is `{"id": "unique_id", "type": "<step type>", "label": "Short label", "settings": {...}}`. `settings` is always present (it may be `{}`).',
      '- An edge is `{"source": "id", "sourceHandle": "out", "target": "id", "targetHandle": "in"}`. `sourceHandle` and `targetHandle` can be left out when the step has one output or one input; write them when a step has several (Filter, Remove duplicates, Check, Compare, Lookup / Join, Append, Output).',
      '- A step takes the table of its input; it never reads a file other than an Input file step. One output can feed several steps.',
      '- Do not write `position` (the app places the steps) or `name` (the person names the flow).',
      `- The step types: ${NODE_TYPES.map((t) => `\`${t}\``).join(', ')}.`,
    ].join('\n'),
    heading(3),
    stepsSection(),
    heading(4),
    formulasSection(input),
    heading(5),
    parametersSection(),
    heading(6),
    HABITS.map((h) => `- ${h}`).join('\n'),
    heading(7),
    examplesSection(),
    heading(8),
    CHECKLIST.map((c) => `- ${c}`).join('\n'),
    heading(9),
    contextSection(input),
    heading(10),
    input.request,
  ];
  return `${sections.join('\n\n')}\n`;
}

/** How many errors the repair text lists; the rest are counted. */
export const REPAIR_ERROR_LIMIT = 50;

/**
 * The text that the person copies back to the AI when its flow has errors (SPEC 20.7 point 4): each error with its step and what to do,
 * and the request to answer again with the complete corrected flow.
 */
export function buildRepairText(errors: readonly FlowReadError[]): string {
  const shown = errors.slice(0, REPAIR_ERROR_LIMIT);
  const lines = shown.map((e, i) => {
    const where: string[] = [];
    if (e.step) where.push(`step "${e.step.id}"${e.step.label && e.step.label !== e.step.id ? ` (${e.step.label})` : ''}`);
    if (e.setting) where.push(`setting "${e.setting}"`);
    if (e.line !== undefined) where.push(`line ${e.line}${e.column !== undefined ? `, column ${e.column}` : ''}`);
    return `${i + 1}. ${where.length > 0 ? `${where.join(', ')}: ` : ''}${e.message}`;
  });
  const more = errors.length > shown.length ? [`... and ${errors.length - shown.length} more. Fix the ones above first; check the whole flow again for the same kind of problem.`] : [];
  return [
    `The flow that you gave has ${errors.length} ${errors.length === 1 ? 'problem' : 'problems'}. The app could not use it.`,
    '',
    ...lines,
    ...more,
    '',
    'Fix every problem and answer again with the complete corrected flow: one JSON object in one ```json block, not only the changed steps. Keep everything that was right.',
  ].join('\n');
}
