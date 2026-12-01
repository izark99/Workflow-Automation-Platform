import { describe, expect, it } from 'vitest';
import { checkOutputNodes } from '../nodes/output';
import { defaultSheetName } from './sheet-names';
import { EngineError } from '../types';
import type { FlowNode } from '../flow/types';

// T10.6: the default name of a sheet, and the rule that a sheet name is unique in the workbook (SPEC 17.2 item 3).
describe('the default name of a sheet', () => {
  it('is the name of the source step', () => {
    expect(defaultSheetName('Exceptions', [])).toBe('Exceptions');
  });
  it('is cut to 31 characters, without the characters that Excel refuses, and without an apostrophe at the ends', () => {
    expect(defaultSheetName('A'.repeat(40), [])).toBe('A'.repeat(31));
    expect(defaultSheetName('Q1/Q2: [draft]? *final*', [])).toBe('Q1Q2 draft final');
    expect(defaultSheetName("'Rows'", [])).toBe('Rows');
    expect(defaultSheetName('  Rows  ', [])).toBe('Rows');
  });
  it('falls back to "Sheet" when nothing is left', () => {
    expect(defaultSheetName('///', [])).toBe('Sheet');
    expect(defaultSheetName('', [])).toBe('Sheet');
  });
  it('is made unique by a number in brackets, ignoring case, and stays within 31 characters', () => {
    expect(defaultSheetName('Rows', ['rows'])).toBe('Rows (2)');
    expect(defaultSheetName('Rows', ['Rows', 'Rows (2)'])).toBe('Rows (3)');
    const long = 'B'.repeat(31);
    const name = defaultSheetName(long, [long]);
    expect(name).toBe(`${'B'.repeat(31 - ' (2)'.length)} (2)`);
    expect(name.length).toBe(31);
  });
});

describe('a sheet name is unique in the workbook', () => {
  const out = (id: string, settings: Record<string, unknown>): FlowNode => ({ id, type: 'output', settings });
  const msg = (nodes: FlowNode[]): string => {
    try {
      checkOutputNodes({ nodes });
    } catch (e) {
      if (e instanceof EngineError) return e.message;
      throw e;
    }
    return '';
  };
  const card = (name: string) => ({ source: 'a:out', name });
  it('names the clashing sheet, the step and the file, for two steps (old shape) as before', () => {
    expect(msg([out('o1', { file: 'R', format: 'xlsx', sheet: 'Rows' }), out('o2', { file: 'R', format: 'xlsx', sheet: 'rows' })])).toContain('"Rows"');
  });
  it('finds a clash inside one step', () => {
    const m = msg([out('o1', { file: 'R', format: 'xlsx', sheets: [card('One'), card('one')] })]);
    expect(m).toContain('Sheet 2 ("one")');
    expect(m).toContain('Sheet 1 ("One")');
  });
  it('finds a clash between a step with sheets and another step of the same file', () => {
    const m = msg([out('o1', { file: 'R', format: 'xlsx', sheets: [card('One'), card('Two')] }), out('o2', { file: 'R', format: 'xlsx', sheet: 'two' })]);
    expect(m).toContain('Output step "o2"');
    expect(m).toContain('"Two"');
    expect(m).toContain('o1');
  });
  it('lets the same name be in two different files', () => {
    expect(msg([out('o1', { file: 'A', format: 'xlsx', sheets: [card('One')] }), out('o2', { file: 'B', format: 'xlsx', sheets: [card('One')] })])).toBe('');
  });
  it('refuses a step with sheets and the format csv in one file with another step', () => {
    expect(msg([out('o1', { file: 'R', format: 'csv' }), out('o2', { file: 'R', format: 'csv' })])).toContain('csv');
  });
});
