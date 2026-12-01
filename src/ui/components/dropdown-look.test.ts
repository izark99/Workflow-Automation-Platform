import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.7b1: the look of the dropdown of Harold Lucian (Select, #031), read from its stylesheet.
const css = readFileSync(new URL('./dropdown.module.css', import.meta.url), 'utf8');
const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector: string): string => {
  const m = bare.match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('the dropdown (#031)', () => {
  it('starts with the license line', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #031 · MIT License');
  });

  it('the trigger is 40 px on ux-surface-2 with its boundary in ux-ink-3, and focus or an open list draws the accent glow', () => {
    const t = rule('.trigger');
    expect(t).toContain('height: var(--control-md)');
    expect(t).toContain('var(--ux-surface-2)');
    expect(t).toContain('border: 1px solid var(--ux-ink-3)');
    const f = rule(".trigger:focus-visible,\n.trigger[aria-expanded='true']");
    expect(f).toContain('var(--ux-accent)');
    expect(f).toContain('var(--ux-accent-soft)');
  });

  it('the chevron turns 180 degrees on a spring', () => {
    expect(rule('.trigger svg')).toContain('var(--ux-spring)');
    expect(rule(".between[aria-expanded='true'] svg")).toContain('rotate(180deg)');
  });

  it('the list is a ux-surface layer with shadow-lg that opens in 450 ms on a spring and closes in 120 ms', () => {
    const p = rule('.popover');
    expect(p).toContain('background: var(--ux-surface)');
    expect(p).toContain('box-shadow: var(--shadow-lg)');
    expect(p).toMatch(/animation:\s*pop-in 450ms/);
    expect(rule(".popover[data-closing='true']")).toMatch(/animation:\s*pop-out 120ms/);
  });

  it('the highlight glides between the options, and the selected option is the accent with a check that springs in', () => {
    expect(rule('.glide')).toMatch(/transition:\s*transform 350ms/);
    expect(rule('.glide')).toContain('var(--ux-spring)');
    expect(rule(".option[aria-selected='true']")).toContain('color: var(--ux-accent)');
    expect(rule('.option svg')).toMatch(/animation:\s*check-in/);
    expect(bare).toMatch(/@keyframes check-in/);
  });

  it('an option keeps the focus ring of the app (the highlight is not the only sign of keyboard focus)', () => {
    expect(bare).not.toMatch(/\.option:focus-visible\s*\{[^}]*outline/);
  });

  it('disabled is 40 % opacity, and reduced motion ends every animation', () => {
    expect(rule('.trigger:disabled')).toContain('opacity: 0.4');
    const reduced = bare.slice(bare.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('animation: none');
    expect(reduced).toContain('transition: none');
  });
});
