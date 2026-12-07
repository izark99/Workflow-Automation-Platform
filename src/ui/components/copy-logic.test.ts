import { describe, expect, it } from 'vitest';
import { COPIED_MS, copyText, countText } from './copy-logic';

describe('copyText', () => {
  it('writes the text to the clipboard and says it worked', async () => {
    const written: string[] = [];
    expect(await copyText('the brief', { writeText: async (t) => void written.push(t) })).toBe(true);
    expect(written).toEqual(['the brief']);
  });
  it('says it did not work when the browser refuses or has no clipboard', async () => {
    expect(await copyText('x', { writeText: async () => { throw new Error('denied'); } })).toBe(false);
    expect(await copyText('x', undefined)).toBe(false);
  });
  it('"Copied" lasts two seconds', () => {
    expect(COPIED_MS).toBe(2000);
  });
  it('writes a count with a thousands separator', () => {
    expect(countText(35214)).toBe('35,214');
    expect(countText(12)).toBe('12');
  });
});
