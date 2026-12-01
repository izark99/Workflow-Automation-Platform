// Lucian UX/UI Prompt #437 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#437

/** How long the first tooltip waits (ms). */
export const FIRST_DELAY_MS = 400;
/** A tooltip that comes within this time of the previous one going away is a neighbour: it shows at once (ms). */
export const NEIGHBOUR_WINDOW_MS = 500;

/** The wait before a tooltip shows, from the time its button is entered and the time the last tooltip went away (null: none yet). */
export function tooltipDelay(now: number, lastHiddenAt: number | null): number {
  return lastHiddenAt !== null && now - lastHiddenAt <= NEIGHBOUR_WINDOW_MS ? 0 : FIRST_DELAY_MS;
}
