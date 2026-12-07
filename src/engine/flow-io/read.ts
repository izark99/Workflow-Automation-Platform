/**
 * Reading a flow file or an AI answer (SPEC 20.3). This module is the finding stage: it takes the text and returns one
 * JSON object, or says what failed. Pure; throws nothing for bad input; no network.
 */

export const MAX_TEXT_BYTES = 2 * 1024 * 1024;
export const MAX_DEPTH = 50;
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
    return { ok: false, error: { message: 'This text is larger than 2 MB, the most the app reads. Give a smaller flow: a flow of this size is not expected.' } };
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
  if (!text.includes('{') && /^\s*[[\d"tfn]/.test(text)) sawNonObject = true;
  return { ok: false, error: { message: sawNonObject ? 'The text is not a flow. Give the flow as one JSON object.' : NO_OBJECT } };
}
