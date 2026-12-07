/** How long "Copied" stays on the button (SPEC 20.7 point 3). */
export const COPIED_MS = 2000;

/** The minimum of the clipboard that this module needs: a test hands in a stand-in. */
export interface ClipboardLike {
  writeText(text: string): Promise<void>;
}

/** Puts the text on the clipboard. Returns false when the browser refuses (no permission, or no secure page), so the caller can say so. */
export async function copyText(text: string, clipboard: ClipboardLike | undefined = typeof navigator === 'undefined' ? undefined : navigator.clipboard): Promise<boolean> {
  if (!clipboard) return false;
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** A count with a thousands separator, the same in every language (numbers keep their format, SPEC 17). */
export const countText = (n: number): string => n.toLocaleString('en-US');
