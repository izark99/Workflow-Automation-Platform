import { describe, expect, it } from 'vitest';
import { pageWindow } from './page-window';

// T11.9a4: the numbers that the pagination of Lucian #449 shows: at most 7 slots, with a gap where pages are left out (0-based pages).
describe('pageWindow', () => {
  it('shows every page when there are 7 or fewer', () => {
    expect(pageWindow(0, 1)).toEqual([0]);
    expect(pageWindow(2, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('keeps the first and the last page and gaps in between, in 7 slots', () => {
    expect(pageWindow(0, 20)).toEqual([0, 1, 2, 3, 4, 'gap', 19]);
    expect(pageWindow(3, 20)).toEqual([0, 1, 2, 3, 4, 'gap', 19]);
    expect(pageWindow(9, 20)).toEqual([0, 'gap', 8, 9, 10, 'gap', 19]);
    expect(pageWindow(16, 20)).toEqual([0, 'gap', 15, 16, 17, 18, 19]);
    expect(pageWindow(19, 20)).toEqual([0, 'gap', 15, 16, 17, 18, 19]);
  });

  it('always has the current page in it and never more than 7 slots', () => {
    for (let n = 1; n <= 40; n++) {
      for (let c = 0; c < n; c++) {
        const w = pageWindow(c, n);
        expect(w.length).toBeLessThanOrEqual(7);
        expect(w).toContain(c);
      }
    }
  });
});
