// How much room a text takes in a cell of a printed sheet, and where it wraps. No React, no ExcelJS.
//
// The file fixes the height of every row (the writer cannot ask Excel to measure the text), so a text that is wider than the planned lines
// would be cut off on paper. The measure is therefore conservative: the advance widths of Calibri 11 (the font of the workbook), with 6 % of
// air, and 5 % more for bold text. A text that Excel fits on two lines can be planned on two lines or on three, never on one that is too few.

/** The advance width of a character in em (1 em = the size of the font), for the characters of ASCII in Calibri. */
const EM: Readonly<Record<string, number>> = {
  ' ': 0.226, '!': 0.326, '"': 0.401, '#': 0.498, $: 0.507, '%': 0.715, '&': 0.682, "'": 0.221, '(': 0.303, ')': 0.303, '*': 0.498, '+': 0.498, ',': 0.25, '-': 0.306, '.': 0.252, '/': 0.386,
  0: 0.507, 1: 0.507, 2: 0.507, 3: 0.507, 4: 0.507, 5: 0.507, 6: 0.507, 7: 0.507, 8: 0.507, 9: 0.507, ':': 0.268, ';': 0.268, '<': 0.498, '=': 0.498, '>': 0.498, '?': 0.463, '@': 0.894,
  A: 0.579, B: 0.544, C: 0.533, D: 0.615, E: 0.488, F: 0.459, G: 0.631, H: 0.623, I: 0.252, J: 0.319, K: 0.52, L: 0.42, M: 0.855, N: 0.646, O: 0.662, P: 0.517, Q: 0.673, R: 0.543, S: 0.459, T: 0.487, U: 0.642, V: 0.567, W: 0.89, X: 0.519, Y: 0.487, Z: 0.468,
  '[': 0.325, '\\': 0.38, ']': 0.325, '^': 0.498, _: 0.498, '`': 0.291,
  a: 0.479, b: 0.525, c: 0.423, d: 0.525, e: 0.498, f: 0.305, g: 0.471, h: 0.525, i: 0.229, j: 0.239, k: 0.455, l: 0.229, m: 0.799, n: 0.525, o: 0.527, p: 0.525, q: 0.525, r: 0.349, s: 0.391, t: 0.335, u: 0.525, v: 0.452, w: 0.715, x: 0.433, y: 0.453, z: 0.395,
  '{': 0.48, '|': 0.46, '}': 0.48, '~': 0.498,
};

const SAFETY = 1.06;
const BOLD = 1.05;
const MARKS = /[̀-ͯ]/g;

/** The width of one character in em: a letter with a mark (a Vietnamese vowel) as its base letter, a wide character (CJK) as a full em. */
function emOf(ch: string): number {
  const known = EM[ch];
  if (known !== undefined) return known;
  const base = ch.normalize('NFD').replace(MARKS, '');
  const b = EM[base[0] ?? ''];
  if (b !== undefined) return base === 'đ' ? EM.d! : b;
  if (ch === 'đ') return EM.d!;
  if (ch === 'Đ') return 0.615;
  const code = ch.codePointAt(0) ?? 0;
  return code >= 0x2e80 ? 1 : 0.55;
}

/** The width of a text in pixels at 96 dpi, for a font of `pt` points. */
export function textWidthPx(text: string, pt: number, bold: boolean): number {
  let em = 0;
  for (const ch of text.normalize('NFC')) em += emOf(ch);
  return em * ((pt * 96) / 72) * SAFETY * (bold ? BOLD : 1);
}

/** The words of a paragraph, each with the space after it: a line may break after a space or after a hyphen. */
function pieces(paragraph: string): string[] {
  return paragraph.match(/[^ -]*-|[^ -]+ *| +/g) ?? [];
}

/** Breaks one piece that is wider than a line into parts that each fit (at least one character a part). */
function breakLong(piece: string, room: number, pt: number, bold: boolean): string[] {
  const parts: string[] = [];
  let cur = '';
  for (const ch of piece.normalize('NFC')) {
    if (cur !== '' && textWidthPx(cur + ch, pt, bold) > room) {
      parts.push(cur);
      cur = ch;
    } else cur += ch;
  }
  if (cur !== '') parts.push(cur);
  return parts;
}

/**
 * The lines of a text in a cell with `room` pixels for the text: hard line breaks are kept, a line breaks after a space or a hyphen, and a
 * word that is wider than a line is broken where it stops fitting. An empty text is one empty line.
 */
export function wrapLines(text: string, room: number, pt = 11, bold = false): string[] {
  const out: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let cur = '';
    for (const piece of pieces(paragraph)) {
      if (textWidthPx((cur + piece).trimEnd(), pt, bold) <= room) {
        cur += piece;
        continue;
      }
      if (cur !== '') out.push(cur.trimEnd());
      if (textWidthPx(piece.trimEnd(), pt, bold) <= room) cur = piece;
      else {
        const parts = breakLong(piece.trimEnd(), room, pt, bold);
        out.push(...parts.slice(0, -1));
        cur = parts.at(-1) ?? '';
      }
    }
    out.push(cur.trimEnd());
  }
  return out.length === 0 ? [''] : out;
}

/** The pixels that a column of `chars` characters has for its text: the width of Excel (7 px a character and 5 of padding) less 6 px of air. */
export const columnRoomPx = (chars: number): number => Math.max(1, chars * 7 + 5 - 6);
