import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Segmented, segmentedKey } from './segmented';

const options = [
  { value: 'all', label: 'All columns' },
  { value: 'chosen', label: 'Chosen columns' },
  { value: 'except', label: 'All columns except' },
];
const html = (value: string, disabled = false): string => renderToStaticMarkup(<Segmented label="Columns" options={options} value={value} disabled={disabled} onChange={() => undefined} />);

describe('Segmented choice', () => {
  it('is a radio group with the label, one radio for each option, and the chosen one checked', () => {
    const h = html('chosen');
    expect(h).toContain('role="radiogroup"');
    expect(h).toContain('aria-label="Columns"');
    expect((h.match(/role="radio"/g) ?? []).length).toBe(3);
    expect((h.match(/aria-checked="true"/g) ?? []).length).toBe(1);
    expect(h).toMatch(/aria-checked="true"[^>]*>(<[^>]+>)*Chosen columns/);
  });
  it('has one place in the Tab order: the chosen radio (the arrows move inside the group)', () => {
    const h = html('except');
    expect((h.match(/tabindex="0"/g) ?? []).length).toBe(1);
    expect((h.match(/tabindex="-1"/g) ?? []).length).toBe(2);
  });
  it('is disabled as a whole', () => {
    expect((html('all', true).match(/disabled=""/g) ?? []).length).toBe(3);
  });
  it('is never a native input or select', () => {
    expect(html('all')).not.toMatch(/<input|<select/);
  });
  it('moves with the arrows, wraps at both ends, and Home and End go to the first and the last', () => {
    expect(segmentedKey(0, 3, 'ArrowRight')).toBe(1);
    expect(segmentedKey(2, 3, 'ArrowRight')).toBe(0);
    expect(segmentedKey(0, 3, 'ArrowLeft')).toBe(2);
    expect(segmentedKey(1, 3, 'ArrowDown')).toBe(2);
    expect(segmentedKey(1, 3, 'ArrowUp')).toBe(0);
    expect(segmentedKey(1, 3, 'Home')).toBe(0);
    expect(segmentedKey(1, 3, 'End')).toBe(2);
    expect(segmentedKey(1, 3, 'a')).toBeNull();
  });
});

describe('Segmented choice: hover', () => {
  // UI_AUDIT_P12 finding 1: the hover colour (ux-ink) won over the chosen colour and made the chosen label the colour of its own pill.
  const css = readFileSync(new URL('./segmented.module.css', import.meta.url), 'utf8');
  it('the hover colour does not apply to the chosen option', () => {
    const hover = css.match(/\.option:hover[^{]*\{/);
    expect(hover?.[0]).toContain(":not([aria-checked='true'])");
  });
});
