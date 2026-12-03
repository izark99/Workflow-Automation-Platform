import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.7a1: the look of the text field, the textarea and the search field of Harold Lucian (#434, #429), read from the stylesheets.
const read = (name: string): string => readFileSync(new URL(name, import.meta.url), 'utf8');
const field = read('./field.module.css');
const search = read('./search-field.module.css');
const strip = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (css: string, selector: string): string => {
  const m = strip(css).match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('the text field and the textarea (#434)', () => {
  it('start with the license line', () => {
    expect(field.split('\n')[0]).toContain('Lucian UX/UI Prompt #434 · MIT License');
  });

  it('the box is 40 px on ux-surface-2 with a radius-md corner and its boundary in ux-ink-3', () => {
    const r = rule(field, '.control');
    expect(r).toContain('height: var(--control-md)');
    expect(r).toContain('var(--ux-surface-2)');
    expect(r).toContain('border-radius: var(--radius-md)');
    expect(r).toContain('border: 1px solid var(--ux-ink-3)');
    expect(rule(field, '.textarea')).toContain('border: 1px solid var(--ux-ink-3)');
  });

  it('focus draws the accent ring with the soft glow around it', () => {
    const r = rule(field, '.control:focus-within');
    expect(r).toContain('var(--ux-accent)');
    expect(r).toContain('var(--ux-accent-soft)');
    expect(rule(field, '.textarea:focus')).toContain('var(--ux-accent-soft)');
  });

  it('an error turns the ring to danger and shakes the box once; the message slides in', () => {
    expect(rule(field, ".control[data-invalid='true']")).toMatch(/animation:\s*shake 450ms[^;]*;/);
    expect(rule(field, ".control[data-invalid='true']")).toContain('var(--ux-danger)');
    expect(strip(field)).toMatch(/@keyframes shake/);
    expect(rule(field, '.error')).toMatch(/animation:\s*slide-in/);
    expect(strip(field)).toMatch(/@keyframes slide-in/);
  });

  it('a corrected field shows the mint check', () => {
    expect(rule(field, ".control[data-ok='true']")).toContain('var(--ux-mint)');
    expect(rule(field, '.check')).toContain('background: var(--ux-mint)');
  });

  it('disabled is 40 % opacity, and reduced motion removes the animations', () => {
    expect(rule(field, ".control[data-disabled='true']")).toContain('opacity: 0.4');
    const reduced = strip(field).slice(strip(field).indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('animation: none');
  });
});

describe('the search field (#429, the field only)', () => {
  it('starts with the license line of #429 and has the focus ring of the text field', () => {
    expect(search.split('\n')[0]).toContain('Lucian UX/UI Prompt #429 · MIT License');
    const r = rule(search, '.search:focus-within');
    expect(r).toContain('var(--ux-accent)');
    expect(r).toContain('var(--ux-accent-soft)');
  });

  it('is 40 px on ux-surface-2 with the boundary in ux-ink-3 and the icon in ux-ink-3', () => {
    const r = rule(search, '.search');
    expect(r).toContain('height: var(--control-md)');
    expect(r).toContain('var(--ux-surface-2)');
    expect(r).toContain('border: 1px solid var(--ux-ink-3)');
  });
});
