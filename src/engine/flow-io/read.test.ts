import { describe, expect, it } from 'vitest';
import { findFlowJson, MAX_TEXT_BYTES } from './read';

const flow = { schemaVersion: 1, nodes: [], edges: [] };
const json = JSON.stringify(flow, null, 2);

function ok(text: string): Record<string, unknown> {
  const r = findFlowJson(text);
  if (!r.ok) throw new Error(`expected ok: ${r.error.message}`);
  return r.value;
}
function fail(text: string) {
  const r = findFlowJson(text);
  if (r.ok) throw new Error('expected an error');
  return r.error;
}

describe('findFlowJson: finding the object', () => {
  it('reads a plain JSON object', () => {
    expect(ok(json)).toEqual(flow);
  });
  it('accepts a byte order mark and CRLF line breaks', () => {
    expect(ok('﻿' + json.replace(/\n/g, '\r\n'))).toEqual(flow);
  });
  it('reads a fenced block with an introduction and a note after it', () => {
    const text = `Here is your flow:\n\n\`\`\`json\n${json}\n\`\`\`\n\nNote: check {the} labels.`;
    expect(ok(text)).toEqual(flow);
  });
  it('reads one object inside other text, with braces and quotes in strings', () => {
    const odd = { schemaVersion: 1, name: 'a "q" } { b', nodes: [], edges: [] };
    expect(ok(`Sure! ${JSON.stringify(odd)} Hope it helps.`)).toEqual(odd);
  });
  it('takes the first candidate that has a nodes list', () => {
    const text = `Example: {"a": 1}\n\`\`\`json\n${json}\n\`\`\`\n\`\`\`json\n{"schemaVersion":1,"nodes":[{"id":"x"}],"edges":[]}\n\`\`\``;
    expect(ok(text)).toEqual(flow);
  });
  it('says there is no object when the text has none', () => {
    expect(fail('I could not make this flow.').message).toMatch(/one JSON object/i);
  });
  it('says there is no flow for text that only starts like a JSON word', () => {
    expect(fail('this is not json').message).toMatch(/No flow found/);
    expect(fail('nothing here').message).toMatch(/No flow found/);
  });
  it('refuses a JSON value that is not an object', () => {
    expect(fail('[1, 2]').message).toMatch(/one JSON object/i);
  });
});

describe('findFlowJson: invalid JSON', () => {
  it('gives line and column and says what to do', () => {
    const e = fail('{\n  "schemaVersion": 1,\n  "nodes": [,\n  "edges": []\n}');
    expect(e.line).toBe(3);
    expect(e.column).toBeGreaterThan(0);
    expect(e.message).toMatch(/line 3/);
  });
  it('names a trailing comma', () => {
    const e = fail('```json\n{\n  "schemaVersion": 1,\n  "nodes": [],\n  "edges": [],\n}\n```');
    expect(e.message).toMatch(/comma/i);
    expect(e.line).toBe(6);
    expect(e.column).toBe(1);
  });
  it('says when the object is cut off', () => {
    const e = fail('{"schemaVersion": 1, "nodes": [], "edges": [');
    expect(e.message).toMatch(/cut off|closing/i);
  });
});

describe('findFlowJson: limits and safety', () => {
  it('refuses a text of more than 2 MB', () => {
    const e = fail(' '.repeat(MAX_TEXT_BYTES + 1));
    expect(e.message).toMatch(/2 MB/);
  });
  it('counts bytes, not characters', () => {
    const e = fail('Ạ'.repeat(MAX_TEXT_BYTES / 2));
    expect(e.message).toMatch(/2 MB/);
  });
  it.each(['__proto__', 'constructor', 'prototype'])('refuses the key %s anywhere', (key) => {
    const text = `{"schemaVersion":1,"nodes":[{"id":"a","settings":{"x":{"${key}":1}}}],"edges":[]}`;
    expect(fail(text).message).toContain(key);
  });
  it('allows a value that only contains the word', () => {
    expect(ok('{"schemaVersion":1,"nodes":[],"edges":[],"note":"constructor"}')).toBeTruthy();
  });
  it('refuses nesting deeper than 50 levels and accepts 50', () => {
    const nest = (n: number) => '['.repeat(n - 1) + '1' + ']'.repeat(n - 1);
    expect(ok(`{"nodes":[],"x":${nest(50)}}`)).toBeTruthy();
    expect(fail(`{"nodes":[],"x":${nest(51)}}`).message).toMatch(/50/);
  });
});
