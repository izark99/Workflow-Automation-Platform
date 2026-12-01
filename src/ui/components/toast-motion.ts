// Lucian UX/UI Prompt #435 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#435

/** How far a toast has to be dragged, to either side, to be dismissed (px). */
export const SWIPE_DISTANCE = 80;

export function swipeDismisses(dx: number): boolean {
  return Math.abs(dx) >= SWIPE_DISTANCE;
}

/**
 * Where each toast sits when the stack fans out: the distance in px from the bottom, for heights listed from the oldest toast to the
 * newest. The newest is at the bottom (0); each older one is above the toasts that are newer than it and the gaps between them.
 */
export function fanOffsets(heights: number[], gap: number): number[] {
  const out: number[] = new Array<number>(heights.length).fill(0);
  let above = 0;
  for (let i = heights.length - 1; i >= 0; i--) {
    out[i] = above;
    above += (heights[i] ?? 0) + gap;
  }
  return out;
}
