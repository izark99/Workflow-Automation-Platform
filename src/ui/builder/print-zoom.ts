// The zoom model of the print preview (SPEC 17.1). Pure: no React, no DOM. The dialog keeps a mode (a fit or a fixed level) and asks
// this module for the scale to draw, the next level, and the scroll position that keeps the point under the pointer.

/** The levels of the list and of `+` and `-`, in percent. 100 % is the paper at 96 dpi (A4 is 794 x 1123 px). */
export const ZOOM_LEVELS = [25, 50, 75, 100, 125, 150, 200, 300, 400] as const;
export const MIN_SCALE = 0.25;
export const MAX_SCALE = 4;

export type ZoomMode = { kind: 'fit-width' } | { kind: 'fit-page' } | { kind: 'fixed'; scale: number };
export interface Size {
  width: number;
  height: number;
}
export interface Point {
  x: number;
  y: number;
}

const EPS = 1e-9;

/** The size of the paper in CSS pixels (96 dpi) from its size in points (1/72 inch). */
export function paperPixels(widthPt: number, heightPt: number): Size {
  return { width: (widthPt * 96) / 72, height: (heightPt * 96) / 72 };
}

export function clampScale(scale: number): number {
  if (!Number.isFinite(scale)) return 1;
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

/** The scale at which the paper is as wide as the area, less the padding on both sides. */
export function fitWidthScale(area: Size, paper: Size, padding: number): number {
  return clampScale((area.width - 2 * padding) / paper.width);
}

/** The scale at which the whole paper is visible in the area, less the padding. */
export function fitPageScale(area: Size, paper: Size, padding: number): number {
  const byWidth = (area.width - 2 * padding) / paper.width;
  const byHeight = (area.height - 2 * padding) / paper.height;
  return clampScale(Math.min(byWidth, byHeight));
}

/** The scale to draw for a mode. The fit modes follow the size of the area; a fixed level does not. */
export function resolveScale(mode: ZoomMode, area: Size, paper: Size, padding: number): number {
  if (mode.kind === 'fit-width') return fitWidthScale(area, paper, padding);
  if (mode.kind === 'fit-page') return fitPageScale(area, paper, padding);
  return clampScale(mode.scale);
}

/** The next level strictly above (`1`) or below (`-1`) the scale. At a limit it stays there. */
export function stepScale(scale: number, direction: 1 | -1): number {
  const levels = ZOOM_LEVELS.map((l) => l / 100);
  if (direction === 1) {
    const next = levels.find((l) => l > scale + EPS);
    return next ?? MAX_SCALE;
  }
  const below = levels.filter((l) => l < scale - EPS);
  return below.length > 0 ? (below[below.length - 1] as number) : MIN_SCALE;
}

export function canZoomIn(scale: number): boolean {
  return scale < MAX_SCALE - EPS;
}

export function canZoomOut(scale: number): boolean {
  return scale > MIN_SCALE + EPS;
}

/**
 * The scroll position after a change of scale that keeps the point of the paper under the pointer where it was.
 * `scroll` is the scroll position of the region and `pointer` the pointer position inside the region, both in pixels.
 */
export function zoomAround(scroll: Point, pointer: Point, from: number, to: number): Point {
  const k = to / from;
  return { x: (scroll.x + pointer.x) * k - pointer.x, y: (scroll.y + pointer.y) * k - pointer.y };
}

/** The scale after one wheel event (Ctrl and wheel, or a pinch): a continuous factor, so many small events do not jump to a limit. */
export function wheelScale(scale: number, deltaY: number, deltaMode: number): number {
  const pixels = deltaMode === 1 ? deltaY * 16 : deltaMode === 2 ? deltaY * 400 : deltaY;
  const capped = Math.max(-200, Math.min(200, pixels));
  return clampScale(scale * Math.exp(-capped * 0.0025));
}

/** The level as a whole percent for the button and the live region. */
export function levelLabel(scale: number): number {
  return Math.round(scale * 100);
}
