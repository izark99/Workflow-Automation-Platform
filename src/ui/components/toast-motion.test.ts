import { describe, expect, it } from 'vitest';
import { fanOffsets, swipeDismisses, SWIPE_DISTANCE } from './toast-motion';

// T11.8a2: the stack of Lucian #435 as numbers. `heights` run from the oldest toast to the newest.
describe('fanOffsets', () => {
  it('puts the newest toast at the bottom and each older one above the heights of the newer ones and the gaps', () => {
    expect(fanOffsets([56, 56, 56], 8)).toEqual([128, 64, 0]);
    expect(fanOffsets([40, 72, 56], 8)).toEqual([144, 64, 0]);
  });

  it('has no offset for a single toast and none for no toast', () => {
    expect(fanOffsets([56], 8)).toEqual([0]);
    expect(fanOffsets([], 8)).toEqual([]);
  });
});

describe('swipeDismisses', () => {
  it('dismisses when the toast was dragged far enough to either side, and springs back otherwise', () => {
    expect(swipeDismisses(SWIPE_DISTANCE)).toBe(true);
    expect(swipeDismisses(-SWIPE_DISTANCE - 1)).toBe(true);
    expect(swipeDismisses(SWIPE_DISTANCE - 1)).toBe(false);
    expect(swipeDismisses(0)).toBe(false);
  });
});
