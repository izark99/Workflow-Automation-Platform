import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.7b2: the look of the date picker of Harold Lucian (DatePicker, #431), read from its stylesheet.
const css = readFileSync(new URL('./date-picker.module.css', import.meta.url), 'utf8');
const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector: string): string => {
  const m = bare.match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+="]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('the date picker (#431)', () => {
  it('starts with the license line, and popover.module.css (the Spatial look) is gone', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #431 · MIT License');
    expect(existsSync(new URL('./popover.module.css', import.meta.url))).toBe(false);
  });

  it('the trigger is 40 px on ux-surface-2 with its boundary in ux-ink-3 and the accent glow on focus', () => {
    const t = rule('.trigger');
    expect(t).toContain('height: var(--control-md)');
    expect(t).toContain('var(--ux-surface-2)');
    expect(t).toContain('border: 1px solid var(--ux-ink-3)');
    expect(rule(".trigger:focus-visible,\n.trigger[aria-expanded='true']")).toContain('var(--ux-accent-soft)');
  });

  it('the calendar is a ux-surface layer with shadow-lg that opens in 450 ms on a spring and closes in 120 ms', () => {
    const p = rule('.popover');
    expect(p).toContain('background: var(--ux-surface)');
    expect(p).toContain('box-shadow: var(--shadow-lg)');
    expect(p).toMatch(/animation:\s*pop-in 450ms/);
    expect(rule(".popover[data-closing='true']")).toMatch(/animation:\s*pop-out 120ms/);
  });

  it('a day is a 32 px circle; the selected day is the accent with its ink; today is the accent with a dot', () => {
    const d = rule('.day');
    expect(d).toContain('height: var(--control-sm)');
    expect(d).toContain('border-radius: var(--radius-full)');
    const s = rule(".day[aria-pressed='true']");
    expect(s).toContain('background: var(--ux-accent)');
    expect(s).toContain('color: var(--ux-accent-ink)');
    expect(rule(".day[data-today='true']")).toContain('color: var(--ux-accent)');
    expect(rule(".day[data-today='true']::after")).toContain('border-radius: var(--radius-full)');
  });

  it('the month slides in from the side it moves to, and the navigation buttons squish when pressed', () => {
    expect(rule('.slideNext')).toMatch(/animation:\s*slide-next 420ms/);
    expect(rule('.slidePrev')).toMatch(/animation:\s*slide-prev 420ms/);
    expect(bare).toMatch(/@keyframes slide-next/);
    expect(bare).toMatch(/@keyframes slide-prev/);
    expect(rule('.nav:active:not(:disabled)')).toContain('--k: 0.86');
  });

  it('reduced motion ends every animation', () => {
    const reduced = bare.slice(bare.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('animation: none');
    expect(reduced).toContain('transition: none');
  });
});
