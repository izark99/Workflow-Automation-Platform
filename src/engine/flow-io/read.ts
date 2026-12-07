/**
 * Reading a flow file or an AI answer (SPEC 20.3). This module is the finding stage: it takes the text and returns one
 * JSON object, or says what failed. Pure; throws nothing for bad input; no network.
 */

import { arrangeLayout } from '../flow/arrange';
import { withBindingPlaceholders } from '../flow/bindable';
import type { FlowDefinition, FlowNode, NodeType } from '../flow/types';
import { NODE_TYPES } from '../flow/types';
import { validateFlow } from '../flow/validate';
import { checkOutputNodes, parseOutputSettings } from '../nodes/output';
import { referencedTables } from '../versions';
import { SETTINGS_CHECKS } from './settings-checks';

export const MAX_TEXT_BYTES = 2 * 1024 * 1024;
export const MAX_DEPTH = 50;
export const TOO_LARGE_MESSAGE = 'This text is larger than 2 MB, the most the app reads. Give a smaller flow: a flow of this size is not expected.';
const REFUSED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export interface FindError {
  message: string;
  /** 1-based, in the text as given to `findFlowJson` (CRLF counts as one break). */
  line?: number;
  column?: number;
}

export type FindResult = { ok: true; value: Record<string, unknown> } | { ok: false; error: FindError };

const NO_OBJECT = 'No flow found in this text. Give the flow as one JSON object (a block that starts with { and ends with }).';

function lineColumn(text: string, position: number): { line: number; column: number } {
  let line = 1;
  let last = -1;
  for (let i = 0; i < position && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      last = i;
    }
  }
  return { line, column: position - last };
}

/** The end index (inclusive) of the balanced object that starts at `start`, or -1 when the text ends first. */
function balancedEnd(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i;
  }
  return -1;
}

/**
 * The index where `candidate` stops being valid JSON. Engines differ in what their parse error says, so the position is
 * found here with a small scanner; it is only called after `JSON.parse` failed.
 */
function invalidJsonPosition(candidate: string): number {
  let i = 0;
  const ws = () => {
    while (i < candidate.length && ' \n\t\r'.includes(candidate.charAt(i))) i++;
  };
  const fail = (): never => {
    throw i;
  };
  const literal = (word: string) => {
    if (!candidate.startsWith(word, i)) fail();
    i += word.length;
  };
  const string = () => {
    i++;
    while (i < candidate.length && candidate[i] !== '"') {
      if (candidate[i] === '\\') i++;
      else if (candidate.charCodeAt(i) < 0x20) fail();
      i++;
    }
    if (i >= candidate.length) fail();
    i++;
  };
  const value = (): void => {
    ws();
    const c = candidate[i];
    if (c === '{') {
      i++;
      ws();
      if (candidate[i] === '}') return void i++;
      for (;;) {
        ws();
        if (candidate[i] !== '"') fail();
        string();
        ws();
        if (candidate[i] !== ':') fail();
        i++;
        value();
        ws();
        if (candidate[i] === ',') i++;
        else if (candidate[i] === '}') return void i++;
        else fail();
      }
    } else if (c === '[') {
      i++;
      ws();
      if (candidate[i] === ']') return void i++;
      for (;;) {
        value();
        ws();
        if (candidate[i] === ',') i++;
        else if (candidate[i] === ']') return void i++;
        else fail();
      }
    } else if (c === '"') string();
    else if (c === 't') literal('true');
    else if (c === 'f') literal('false');
    else if (c === 'n') literal('null');
    else {
      const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(candidate.slice(i));
      if (!m) fail();
      else i += m[0].length;
    }
  };
  try {
    value();
    ws();
    return i < candidate.length ? i : candidate.length;
  } catch (at) {
    return typeof at === 'number' ? at : candidate.length;
  }
}

function checkSafety(value: unknown): FindError | undefined {
  const walk = (v: unknown, depth: number): FindError | undefined => {
    if (v === null || typeof v !== 'object') return undefined;
    if (depth > MAX_DEPTH) {
      return { message: `The JSON is nested deeper than ${MAX_DEPTH} levels. A flow is not that deep: check that the answer is a flow and give it again.` };
    }
    for (const key of Object.keys(v)) {
      if (REFUSED_KEYS.has(key)) {
        return { message: `The key "${key}" is not allowed in a flow. Remove it and give the flow again.` };
      }
    }
    for (const child of Object.values(v)) {
      const found = walk(child, depth + 1);
      if (found) return found;
    }
    return undefined;
  };
  return walk(value, 1);
}

export function findFlowJson(rawText: string): FindResult {
  if (new TextEncoder().encode(rawText).length > MAX_TEXT_BYTES) {
    return { ok: false, error: { message: TOO_LARGE_MESSAGE } };
  }
  const text = rawText.replace(/^\u{FEFF}/u, '').replace(/\r\n?/g, '\n');

  let firstFailure: FindError | undefined;
  let failureHasNodes = false;
  let sawNonObject = false;
  const note = (error: FindError, hasNodes: boolean) => {
    if (!firstFailure || (hasNodes && !failureHasNodes)) {
      firstFailure = error;
      failureHasNodes = hasNodes;
    }
  };

  let from = 0;
  while (from < text.length) {
    const start = text.indexOf('{', from);
    if (start < 0) break;
    const end = balancedEnd(text, start);
    if (end < 0) {
      const at = lineColumn(text, text.length);
      note(
        { message: `The JSON is cut off: it has no closing } or ] at line ${at.line}, column ${at.column}. Give the complete flow again.`, ...at },
        text.slice(start).includes('"nodes"'),
      );
      break;
    }
    const candidate = text.slice(start, end + 1);
    try {
      const value: unknown = JSON.parse(candidate);
      if (value !== null && typeof value === 'object' && !Array.isArray(value) && Array.isArray((value as { nodes?: unknown }).nodes)) {
        const unsafe = checkSafety(value);
        if (unsafe) return { ok: false, error: unsafe };
        return { ok: true, value: value as Record<string, unknown> };
      }
    } catch {
      const position = start + invalidJsonPosition(candidate);
      const at = lineColumn(text, position);
      let hint = 'Fix it and give the flow again.';
      const before = text.slice(start, position).trimEnd();
      if (/[}\]]/.test(text[position] ?? '') && before.endsWith(',')) hint = 'There is a comma before a closing bracket: remove the comma and give the flow again.';
      note({ message: `The JSON is not valid at line ${at.line}, column ${at.column}. ${hint}`, ...at }, candidate.includes('"nodes"'));
    }
    from = end + 1;
  }

  if (firstFailure) return { ok: false, error: firstFailure };
  if (!text.includes('{')) {
    try {
      JSON.parse(text);
      sawNonObject = true; // valid JSON that is a list, a number, a text, true, false or null
    } catch {
      /* not JSON at all: the text says there is no flow */
    }
  }
  return { ok: false, error: { message: sawNonObject ? 'The text is not a flow. Give the flow as one JSON object.' : NO_OBJECT } };
}

// ---- The checking stage (SPEC 20.3 points 4, 5 and 7) ----

export const MAX_STEPS = 300;
/** The line that each SQL step gets as a warning (SPEC 20.3 point 6). */
export const SQL_WARNING = 'This step runs a query in your browser on the data of this flow only. Read it before you run the flow.';
/** The size of a card on the canvas, for the layout of a step that has no position (the builder uses the same). */
const CARD = { width: 240, height: 56 };

export interface FlowReadError {
  /** The step the error is about. Missing for an error of the whole flow. */
  step?: { id: string; label: string };
  /** The setting, when the error names one. */
  setting?: string;
  /** Says what failed and what to do next. */
  message: string;
  line?: number;
  column?: number;
}

export interface FlowReadWarning {
  step?: { id: string; label: string };
  message: string;
}

export interface ReadContext {
  /** The names of the reference tables that exist. */
  refTableNames: readonly string[];
}

export type ReadResult =
  | { ok: true; definition: FlowDefinition; name: string; warnings: FlowReadWarning[] }
  | { ok: false; errors: FlowReadError[] };

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const labelOf = (n: { id: string; label?: unknown }) => (typeof n.label === 'string' && n.label !== '' ? n.label : n.id);

/** The steps of the raw flow that are well formed enough for their settings to be checked. */
function checkable(raw: unknown[]): FlowNode[] {
  return raw.filter(
    (n): n is FlowNode =>
      isObject(n) && typeof n.id === 'string' && typeof n.type === 'string' && (NODE_TYPES as readonly string[]).includes(n.type) && isObject(n.settings),
  );
}

/** Warnings do not stop an import: a reference table that is named and missing, and each SQL step. In the order of the steps. */
function warningsOf(definition: FlowDefinition, tableNames: readonly string[]): FlowReadWarning[] {
  const known = new Set(tableNames);
  const warnings: FlowReadWarning[] = [];
  for (const node of definition.nodes) {
    const step = { id: node.id, label: labelOf(node) };
    // The names are compared as the Lookup, Pivot and Reference table steps compare them: exactly (`versions.ts`).
    for (const table of referencedTables({ nodes: [node] })) {
      if (!known.has(table)) {
        warnings.push({
          step,
          message: `The reference table "${table}" does not exist in this app. The flow is imported, but it cannot run until a table with this name exists. Create the table, or change the name in the step.`,
        });
      }
    }
    if (node.type === 'sql') warnings.push({ step, message: SQL_WARNING });
  }
  return warnings;
}

export function readFlowText(text: string, context: ReadContext): ReadResult {
  const found = findFlowJson(text);
  if (!found.ok) return { ok: false, errors: [found.error] };
  const value = found.value;
  const rawNodes = value.nodes as unknown[];
  if (rawNodes.length > MAX_STEPS) {
    return {
      ok: false,
      errors: [{ message: `The flow has ${rawNodes.length} steps, but the app reads at most ${MAX_STEPS}. Split it into smaller flows and import them one by one.` }],
    };
  }

  const steps = checkable(rawNodes);
  const stepOf = (id: string | undefined): FlowReadError['step'] => {
    if (id === undefined) return undefined;
    const n = steps.find((s) => s.id === id);
    return n ? { id, label: labelOf(n) } : { id, label: id };
  };
  const indexOf = (id: string | undefined): number => (id === undefined ? -1 : steps.findIndex((s) => s.id === id));
  const collected: { index: number; error: FlowReadError }[] = [];
  const add = (id: string | undefined, error: Omit<FlowReadError, 'step'>) => {
    const step = stepOf(id);
    collected.push({ index: indexOf(id), error: step ? { step, ...error } : error });
  };

  const validation = validateFlow(value);
  if (!validation.ok) for (const e of validation.errors) add(e.nodeId, { message: e.message });

  const shapeBroken = !validation.ok && validation.errors.some((e) => e.code === 'invalid_shape');
  if (!shapeBroken) {
    for (const node of steps) {
      const check = SETTINGS_CHECKS[node.type as NodeType];
      if (typeof check !== 'function') continue;
      const settings = withBindingPlaceholders({ nodes: [{ type: node.type, settings: node.settings }] }).nodes[0]!.settings;
      const problem = check(settings, node);
      if (problem) add(node.id, { message: problem.message });
    }
    // The Output steps are checked together: sheet names, one format for a file.
    const outputs = steps.filter((n) => {
      if (n.type !== 'output') return false;
      try {
        parseOutputSettings(withBindingPlaceholders({ nodes: [{ type: n.type, settings: n.settings }] }).nodes[0]!.settings, n.id);
        return true;
      } catch {
        return false;
      }
    });
    try {
      checkOutputNodes(withBindingPlaceholders({ nodes: outputs }));
    } catch (error) {
      add((error as { nodeId?: string }).nodeId, { message: error instanceof Error ? error.message : String(error) });
    }
  }

  if (collected.length > 0) {
    // Stable: the errors of the whole flow first, then the steps in their order.
    const errors = collected.map((c, seq) => ({ ...c, seq })).sort((a, b) => a.index - b.index || a.seq - b.seq).map((c) => c.error);
    return { ok: false, errors };
  }
  if (!validation.ok) return { ok: false, errors: [{ message: 'The flow is not valid. Check it and give it again.' }] };

  // The object of the file, not the validated copy, so that reading what the export wrote gives back an equal definition.
  const flow = value as unknown as FlowDefinition;
  const missing = flow.nodes.some((n) => n.position === undefined);
  let definition = flow;
  if (missing) {
    const positions = arrangeLayout(flow, CARD);
    definition = { ...flow, nodes: flow.nodes.map((n) => (n.position === undefined && positions[n.id] ? { ...n, position: positions[n.id] } : n)) };
  }
  const name = typeof value.name === 'string' ? value.name.trim() : '';
  return { ok: true, definition, name, warnings: warningsOf(definition, context.refTableNames) };
}
