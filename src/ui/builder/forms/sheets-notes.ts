// What the canvas did to the sheet cards of an Output step (a card removed with its connection, a card added for a new connection), told to the
// group "Sheets" of that step so that it can say so in a polite message. No data travels in the event but the notes.
import type { SheetNote } from './output-sheets-logic';

const EVENT = 'dfw:sheet-notes';

export function announceSheetNotes(stepId: string, notes: readonly SheetNote[]): void {
  if (notes.length > 0) window.dispatchEvent(new CustomEvent(EVENT, { detail: { stepId, notes } }));
}

/** Calls `listener` with the notes of every change of `stepId`; returns the function that stops listening. */
export function onSheetNotes(stepId: string, listener: (notes: readonly SheetNote[]) => void): () => void {
  const handler = (e: Event): void => {
    const d = (e as CustomEvent<{ stepId: string; notes: readonly SheetNote[] }>).detail;
    if (d.stepId === stepId) listener(d.notes);
  };
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
