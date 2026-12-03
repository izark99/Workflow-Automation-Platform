import { describe, expect, it } from 'vitest';
import { FIRST_DELAY_MS, NEIGHBOUR_WINDOW_MS, tooltipDelay } from './tooltip-timing';

// T11.8b: the tooltip of Lucian #437 waits 400 ms before the first one, and shows the next one at once while the person moves along a row.
describe('tooltipDelay', () => {
  it('is 400 ms for the first tooltip, and when the last one went away long ago', () => {
    expect(FIRST_DELAY_MS).toBe(400);
    expect(tooltipDelay(10_000, null)).toBe(400);
    expect(tooltipDelay(10_000, 10_000 - NEIGHBOUR_WINDOW_MS - 1)).toBe(400);
  });

  it('is 0 for a neighbour: the previous tooltip went away a moment ago', () => {
    expect(tooltipDelay(10_000, 10_000)).toBe(0);
    expect(tooltipDelay(10_000, 10_000 - NEIGHBOUR_WINDOW_MS)).toBe(0);
  });
});
