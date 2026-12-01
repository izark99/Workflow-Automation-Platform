// The default name of a sheet of an Output step (SPEC 17.2 item 3): the name of its source step, cut to 31 characters, without the
// characters that Excel refuses, and made unique in the workbook by a number in brackets.

export const MAX_SHEET_NAME = 31;
const REFUSED = /[[\]:*?/\\]/g;

/** `name` as a sheet name that Excel accepts, or "Sheet" when nothing is left of it. */
export function cleanSheetName(name: string): string {
  const cleaned = name.replace(REFUSED, '').replace(/\s+/g, ' ').trim().replace(/^'+|'+$/g, '').trim();
  const cut = cleaned.slice(0, MAX_SHEET_NAME).trim().replace(/^'+|'+$/g, '');
  return cut === '' ? 'Sheet' : cut;
}

/** A name for a new sheet from the name of its source step, unique among `taken` (names ignore case) and at most 31 characters. */
export function defaultSheetName(stepName: string, taken: readonly string[]): string {
  const used = new Set(taken.map((t) => t.toLowerCase()));
  const base = cleanSheetName(stepName);
  if (!used.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) {
    const suffix = ` (${n})`;
    const candidate = `${base.slice(0, MAX_SHEET_NAME - suffix.length).trimEnd()}${suffix}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}
