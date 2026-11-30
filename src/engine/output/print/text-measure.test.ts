import { describe, expect, it } from 'vitest';
import { columnRoomPx, textWidthPx, wrapLines } from './text-measure';

describe('the width of a text', () => {
  it('is wider for more characters, for capitals than for lower case, and for bold than for plain text', () => {
    expect(textWidthPx('aaaa', 11, false)).toBeGreaterThan(textWidthPx('aa', 11, false));
    expect(textWidthPx('MMMM', 11, false)).toBeGreaterThan(textWidthPx('mmmm', 11, false));
    expect(textWidthPx('Report', 11, true)).toBeGreaterThan(textWidthPx('Report', 11, false));
    expect(textWidthPx('Report', 14, false)).toBeGreaterThan(textWidthPx('Report', 11, false));
  });
  it('is at least what Calibri 11 needs: ten digits are over 70 px (7 px each), with air on top', () => {
    expect(textWidthPx('0123456789', 11, false)).toBeGreaterThanOrEqual(70);
  });
  it('gives a Vietnamese vowel the width of its base letter, and a wide character a full em', () => {
    expect(textWidthPx('ệ', 11, false)).toBeCloseTo(textWidthPx('e', 11, false), 5);
    expect(textWidthPx('Đ', 11, false)).toBeGreaterThan(textWidthPx('D', 11, false) - 1);
    expect(textWidthPx('漢', 11, false)).toBeGreaterThan(textWidthPx('M', 11, false));
  });
});

describe('the lines of a text', () => {
  const room = columnRoomPx(20);
  it('is one line when the text fits, and an empty text is one empty line', () => {
    expect(wrapLines('short', room)).toEqual(['short']);
    expect(wrapLines('', room)).toEqual(['']);
  });
  it('breaks after a space and keeps every word', () => {
    const lines = wrapLines('one two three four five six seven eight nine ten eleven twelve', room);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe('one two three four five six seven eight nine ten eleven twelve');
    for (const l of lines) expect(textWidthPx(l, 11, false)).toBeLessThanOrEqual(room);
  });
  it('keeps the hard line breaks, and breaks after a hyphen', () => {
    expect(wrapLines('a\nb\n\nc', room)).toEqual(['a', 'b', '', 'c']);
    const lines = wrapLines('alpha-beta-gamma-delta-epsilon-zeta-eta-theta', room);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join('')).toBe('alpha-beta-gamma-delta-epsilon-zeta-eta-theta');
  });
  it('breaks a word that is wider than a line where it stops fitting, and loses no character', () => {
    const word = 'x'.repeat(80);
    const lines = wrapLines(word, room);
    expect(lines.length).toBeGreaterThan(2);
    expect(lines.join('')).toBe(word);
    for (const l of lines) expect(textWidthPx(l, 11, false)).toBeLessThanOrEqual(room);
  });
  it('a bigger font or bold text takes more lines in the same room', () => {
    const text = 'Báo cáo chấm công tháng chín năm hai nghìn không trăm hai mươi sáu';
    expect(wrapLines(text, room, 18, false).length).toBeGreaterThan(wrapLines(text, room, 11, false).length);
    expect(wrapLines(text, room, 11, true).length).toBeGreaterThanOrEqual(wrapLines(text, room, 11, false).length);
  });
  it('gives the pixels of a column the way Excel does: 7 px a character, 5 of padding, 6 px of air', () => {
    expect(columnRoomPx(10)).toBe(69);
    expect(columnRoomPx(0)).toBe(1);
  });
});
