import { describe, expect, it } from 'vitest';
import { HISTORY_LIMIT, canRedo, canUndo, live, push, redo, settle, startHistory, undo } from './history';

describe('the undo history', () => {
  it('undoes and redoes step by step, and a new step clears the redo list', () => {
    let h = startHistory('a');
    h = push(h, 'b');
    h = push(h, 'c');
    expect(h.present).toBe('c');
    h = undo(h);
    expect(h.present).toBe('b');
    expect(canRedo(h)).toBe(true);
    h = redo(h);
    expect(h.present).toBe('c');
    h = undo(undo(h));
    expect([h.present, canUndo(h)]).toEqual(['a', false]);
    h = push(h, 'x');
    expect(canRedo(h)).toBe(false);
    expect(undo(undo(h))).toEqual(undo(h));
  });
  it('keeps 50 steps and drops the oldest', () => {
    let h = startHistory(0);
    for (let i = 1; i <= 80; i++) h = push(h, i);
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    for (let i = 0; i < 100; i++) h = undo(h);
    expect(h.present).toBe(80 - HISTORY_LIMIT);
  });
  it('makes one step of a run of edits with one key, and a step of its own for another key', () => {
    let h = startHistory('');
    h = push(h, 'a', 'text');
    h = push(h, 'ab', 'text');
    h = push(h, 'abc', 'text');
    expect(h.past).toHaveLength(1);
    h = push(h, 'abcd', 'other');
    expect(h.past).toHaveLength(2);
    expect(undo(h).present).toBe('abc');
    expect(undo(undo(h)).present).toBe('');
  });
  it('a drag is one step: the live moves add none and the drop adds one from where it began', () => {
    let h = startHistory('start');
    h = live(h, 'p1');
    h = live(h, 'p2');
    expect(h.past).toHaveLength(0);
    h = settle(h, 'start', 'end');
    expect(h.past).toEqual(['start']);
    expect(undo(h).present).toBe('start');
  });
  it('a state equal to the present is not a step', () => {
    const h = startHistory({ a: 1 });
    expect(push(h, h.present)).toBe(h);
  });
});
