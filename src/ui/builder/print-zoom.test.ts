import { describe, expect, it } from 'vitest';
import { PAPER_POINTS } from '../../engine/output/print/pagination';
import {
  ZOOM_LEVELS,
  MIN_SCALE,
  MAX_SCALE,
  paperPixels,
  clampScale,
  fitWidthScale,
  fitPageScale,
  resolveScale,
  stepScale,
  canZoomIn,
  canZoomOut,
  zoomAround,
  wheelScale,
  levelLabel,
} from './print-zoom';

const a4 = paperPixels(PAPER_POINTS.A4.width, PAPER_POINTS.A4.height);
const a4Landscape = paperPixels(PAPER_POINTS.A4.height, PAPER_POINTS.A4.width);
const wide = { width: 2000, height: 500 };

describe('paperPixels', () => {
  it('gives A4 at 96 dpi as 794 x 1123', () => {
    expect(Math.round(a4.width)).toBe(794);
    expect(Math.round(a4.height)).toBe(1123);
  });
});

describe('levels and clamp', () => {
  it('runs from 25 % to 400 %', () => {
    expect(ZOOM_LEVELS[0]).toBe(25);
    expect(ZOOM_LEVELS[ZOOM_LEVELS.length - 1]).toBe(400);
    expect(MIN_SCALE).toBe(0.25);
    expect(MAX_SCALE).toBe(4);
  });
  it('clamps below and above the range', () => {
    expect(clampScale(0.01)).toBe(0.25);
    expect(clampScale(9)).toBe(4);
    expect(clampScale(1.3)).toBe(1.3);
  });
});

describe('fit', () => {
  const area = { width: 900, height: 700 };
  it('fit width makes the page as wide as the area minus the padding', () => {
    expect(fitWidthScale(area, a4, 20)).toBeCloseTo(860 / a4.width, 10);
  });
  it('fit page makes the whole page visible', () => {
    const s = fitPageScale(area, a4, 20);
    expect(a4.width * s).toBeLessThanOrEqual(860 + 1e-9);
    expect(a4.height * s).toBeLessThanOrEqual(660 + 1e-9);
    expect(a4.height * s).toBeCloseTo(660, 6);
  });
  it('fit page for a landscape page is limited by the width', () => {
    const s = fitPageScale(area, a4Landscape, 20);
    expect(a4Landscape.width * s).toBeCloseTo(860, 6);
  });
  it('a paper that is wider than high', () => {
    expect(fitWidthScale(area, wide, 0)).toBeCloseTo(0.45, 10);
    expect(fitPageScale(area, wide, 0)).toBeCloseTo(0.45, 10);
    expect(fitPageScale({ width: 900, height: 100 }, wide, 0)).toBeCloseTo(0.25, 10);
  });
  it('clamps a fit that falls below 25 % or above 400 %', () => {
    expect(fitWidthScale({ width: 100, height: 100 }, a4, 20)).toBe(0.25);
    expect(fitWidthScale({ width: 9000, height: 100 }, { width: 100, height: 100 }, 0)).toBe(4);
  });
  it('an area smaller than the padding still gives the minimum', () => {
    expect(fitWidthScale({ width: 10, height: 10 }, a4, 20)).toBe(0.25);
  });
});

describe('resolveScale', () => {
  const area = { width: 900, height: 700 };
  it('follows the area for the fit modes and not for a fixed level', () => {
    const small = { width: 500, height: 700 };
    expect(resolveScale({ kind: 'fit-width' }, area, a4, 20)).not.toBe(resolveScale({ kind: 'fit-width' }, small, a4, 20));
    expect(resolveScale({ kind: 'fixed', scale: 1.5 }, area, a4, 20)).toBe(1.5);
    expect(resolveScale({ kind: 'fixed', scale: 1.5 }, small, a4, 20)).toBe(1.5);
  });
  it('clamps a fixed level', () => {
    expect(resolveScale({ kind: 'fixed', scale: 10 }, area, a4, 20)).toBe(4);
  });
});

describe('step', () => {
  it('goes to the next level above and below a level', () => {
    expect(stepScale(1, 1)).toBe(1.25);
    expect(stepScale(1, -1)).toBe(0.75);
    expect(stepScale(0.25, -1)).toBe(0.25);
    expect(stepScale(4, 1)).toBe(4);
  });
  it('from a fit value goes to the next level strictly above or below', () => {
    expect(stepScale(0.87, 1)).toBe(1);
    expect(stepScale(0.87, -1)).toBe(0.75);
    expect(stepScale(0.1, 1)).toBe(0.25);
    expect(stepScale(0.1, -1)).toBe(0.25);
  });
  it('tells when a button is disabled', () => {
    expect(canZoomIn(4)).toBe(false);
    expect(canZoomIn(3.99)).toBe(true);
    expect(canZoomOut(0.25)).toBe(false);
    expect(canZoomOut(0.26)).toBe(true);
    expect(canZoomIn(1)).toBe(true);
    expect(canZoomOut(1)).toBe(true);
  });
});

describe('zoom around a point', () => {
  it('keeps the point of the paper under the pointer where it was', () => {
    const scroll = { x: 120, y: 340 };
    const pointer = { x: 300, y: 200 };
    const s0 = 1;
    const s1 = 2.5;
    const next = zoomAround(scroll, pointer, s0, s1);
    const before = { x: (scroll.x + pointer.x) / s0, y: (scroll.y + pointer.y) / s0 };
    const after = { x: (next.x + pointer.x) / s1, y: (next.y + pointer.y) / s1 };
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.y).toBeCloseTo(before.y, 9);
  });
  it('is the identity for the same scale', () => {
    expect(zoomAround({ x: 5, y: 6 }, { x: 1, y: 2 }, 1.5, 1.5)).toEqual({ x: 5, y: 6 });
  });
});

describe('wheel', () => {
  it('turns the wheel up into a larger scale and down into a smaller one', () => {
    expect(wheelScale(1, -100, 0)).toBeGreaterThan(1);
    expect(wheelScale(1, 100, 0)).toBeLessThan(1);
  });
  it('a small pinch event changes the scale a little', () => {
    const s = wheelScale(1, -2, 0);
    expect(s).toBeGreaterThan(1);
    expect(s).toBeLessThan(1.05);
  });
  it('stays in the range', () => {
    expect(wheelScale(4, -1000, 0)).toBe(4);
    expect(wheelScale(0.25, 1000, 0)).toBe(0.25);
  });
  it('reads a line delta as about 16 px each', () => {
    expect(wheelScale(1, -1, 1)).toBeCloseTo(wheelScale(1, -16, 0), 10);
  });
});

describe('label', () => {
  it('writes the level as a rounded percent', () => {
    expect(levelLabel(1)).toBe(100);
    expect(levelLabel(0.8734)).toBe(87);
    expect(levelLabel(4)).toBe(400);
  });
});
