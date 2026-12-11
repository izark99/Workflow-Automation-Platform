// The edits of the properties panel (SPEC 22.1 item 5), as pure functions on the canvas. No React. Each returns a new canvas and leaves the
// objects that it does not touch as they were. The reader and the plan decide what is valid (a mode that cannot be written is moved with a warning).
import { CANVAS_LIMITS } from '../../../engine/output/print/canvas/types';
import type { CanvasObject, CanvasSignatures, PageMode, PrintCanvas } from '../../../engine/output/print/canvas/types';
import { DEFAULT_SIGNER_LINE, MAX_LINE_LENGTH, MAX_SIGNERS, newSigner } from '../../../engine/output/print/settings';
import type { PrintSigner } from '../../../engine/output/print/settings';
import { PRINT_TOKENS } from '../../../engine/output/print/tokens';

export { MAX_SIGNERS, MAX_LINE_LENGTH };

/** The page modes that an object can have: the table is always on the first page and has no mode setting. */
export function modesOf(o: CanvasObject): readonly PageMode[] {
  if (o.kind === 'table') return [];
  if (o.kind === 'image') return ['first', 'every', 'last', 'follows'];
  return ['first', 'every', 'last', 'follows'];
}

/** The settings to change; the reader and the plan check the values. */
type Patch = Record<string, unknown>;

/** Changes some settings of one object. An unknown id changes nothing. A mode on the table is ignored. */
export function patchObject(canvas: PrintCanvas, id: string, patch: Patch): PrintCanvas {
  return {
    objects: canvas.objects.map((o) => {
      if (o.id !== id) return o;
      const next = { ...o, ...patch } as CanvasObject;
      if (o.kind === 'table') return { ...next, mode: 'first' } as CanvasObject;
      return next;
    }),
  };
}

/** Changes one signer of a signature object. */
export function patchSigner(canvas: PrintCanvas, id: string, index: number, change: Partial<PrintSigner>): PrintCanvas {
  return {
    objects: canvas.objects.map((o): CanvasObject => (o.id === id && o.kind === 'signatures' ? { ...o, signers: o.signers.map((s, i) => (i === index ? { ...s, ...change } : s)) } : o)),
  };
}

export function addSignerTo(canvas: PrintCanvas, id: string): PrintCanvas {
  return {
    objects: canvas.objects.map((o): CanvasObject => (o.id === id && o.kind === 'signatures' && o.signers.length < MAX_SIGNERS ? { ...o, signers: [...o.signers, newSigner()] } : o)),
  };
}

/** Removes a signer; the last one stays (a signature object with no signer is not valid). */
export function removeSignerFrom(canvas: PrintCanvas, id: string, index: number): PrintCanvas {
  return {
    objects: canvas.objects.map((o): CanvasObject => (o.id === id && o.kind === 'signatures' && o.signers.length > 1 ? { ...o, signers: o.signers.filter((_, i) => i !== index) } : o)),
  };
}

export const canAddSigner = (o: CanvasSignatures): boolean => o.signers.length < MAX_SIGNERS;

/** The text with `{token}` put in place of the selection (or at the end when there is none). Returns the text and the caret after the token. */
export function insertToken(text: string, token: string, start?: number, end?: number): { text: string; caret: number } {
  const s = start === undefined ? text.length : Math.min(Math.max(0, start), text.length);
  const e = end === undefined ? s : Math.min(Math.max(s, end), text.length);
  const piece = token === 'param' ? '{param:key}' : `{${token}}`;
  return { text: text.slice(0, s) + piece + text.slice(e), caret: s + piece.length };
}

/** The entries of the token menu: every token of section 16.2 and `{param:key}` (SPEC 22.1 item 5). */
export const TOKEN_MENU: readonly string[] = [...PRINT_TOKENS, 'param'];

/** The next id for a new object of a kind: `text-2` when `text-1` exists; short, and within the limit of the reader. */
export function newId(canvas: PrintCanvas, kind: CanvasObject['kind']): string {
  const used = new Set(canvas.objects.map((o) => o.id));
  for (let n = 1; ; n++) {
    const id = `${kind === 'pageNumbers' ? 'page-numbers' : kind}-${n}`;
    if (!used.has(id) && id.length <= CANVAS_LIMITS.idLength) return id;
  }
}

export { DEFAULT_SIGNER_LINE };

/** The text of a text box after an edit in place: cut to the limit, a line break as a space. An object that is not a text box is left as it is. */
export function commitText(canvas: PrintCanvas, id: string, typed: string): PrintCanvas {
  const text = typed.replace(/[\r\n]+/g, ' ').slice(0, MAX_LINE_LENGTH);
  return { objects: canvas.objects.map((o): CanvasObject => (o.id === id && o.kind === 'text' ? { ...o, text } : o)) };
}

/** The text that the editor in place starts with: the stored text, with its tokens, not the text that the page shows. */
export function textOf(canvas: PrintCanvas, id: string): string | null {
  const o = canvas.objects.find((x) => x.id === id);
  return o && o.kind === 'text' ? o.text : null;
}
