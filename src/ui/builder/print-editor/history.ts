// The undo history of the popup (SPEC 22.1 item 3): 50 steps. Pure: no React. A state is a value that is replaced, never changed.

export const HISTORY_LIMIT = 50;

export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** The key of the last step, so that a run of edits of one field is one step. */
  key: string | null;
}

export const startHistory = <T>(present: T): History<T> => ({ past: [], present, future: [], key: null });

/**
 * A new state as one step. A step with the same `key` as the last one (typing in one field) replaces it instead of adding another.
 * A state equal to the present adds nothing. A new step clears the redo list.
 */
export function push<T>(h: History<T>, next: T, key: string | null = null): History<T> {
  if (Object.is(next, h.present)) return h;
  if (key !== null && key === h.key && h.past.length > 0) return { past: h.past, present: next, future: [], key };
  const past = [...h.past, h.present];
  return { past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past, present: next, future: [], key };
}

/** Changes the present while a drag runs, with no step: the drop adds the one step. */
export const live = <T>(h: History<T>, next: T): History<T> => ({ ...h, present: next });

/** The drop of a drag: the step from `base` (the state before the drag) to `next`. */
export const settle = <T>(h: History<T>, base: T, next: T): History<T> => push({ ...h, present: base, key: null }, next);

export const canUndo = <T>(h: History<T>): boolean => h.past.length > 0;
export const canRedo = <T>(h: History<T>): boolean => h.future.length > 0;

export function undo<T>(h: History<T>): History<T> {
  if (h.past.length === 0) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1]!, future: [h.present, ...h.future], key: null };
}

export function redo<T>(h: History<T>): History<T> {
  if (h.future.length === 0) return h;
  return { past: [...h.past, h.present], present: h.future[0]!, future: h.future.slice(1), key: null };
}
