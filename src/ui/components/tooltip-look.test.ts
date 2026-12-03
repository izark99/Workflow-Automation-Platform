import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.8b: the tooltip of the icon button and the popover of the info button, with the look of Harold Lucian (Tooltip, #437).
const read = (n: string): string => readFileSync(new URL(n, import.meta.url), 'utf8');
const tip = read('./tooltip.module.css');
const info = read('./info-tip.module.css');
const button = read('./button.module.css');
const strip = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (css: string, selector: string): string => {
  const m = strip(css).match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+="]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('the tooltip (#437)', () => {
  it('starts with the license line, and the button stylesheet has no tooltip any more', () => {
    expect(tip.split('\n')[0]).toContain('Lucian UX/UI Prompt #437 · MIT License');
    expect(strip(button)).not.toContain('::after');
  });

  it('is a small pill with the ink of the page on the ink colour (the surface-3 pill in the dark theme), on a spring', () => {
    const r = rule(tip, '.tip::after');
    expect(r).toContain('light-dark(var(--ux-ink), var(--ux-surface-3))');
    expect(r).toContain('light-dark(var(--ux-surface), var(--ux-ink))');
    expect(r).toContain('var(--shadow-lg)');
    expect(rule(tip, '.tip:hover::after')).toContain('cubic-bezier(0.3, 1.6, 0.5, 1)');
  });

  it('waits 400 ms before the first tooltip and shows a neighbour at once', () => {
    expect(rule(tip, '.tip:hover::after')).toContain('transition-delay: 400ms');
    expect(rule(tip, ".tip[data-tip-near]:hover::after")).toContain('transition-delay: 0ms');
    expect(rule(tip, '.tip:focus-visible::after')).toContain('opacity: 1');
    expect(rule(tip, ".tip[data-tooltip-off]::after")).toContain('opacity: 0');
    expect(rule(tip, ".tip[aria-expanded='true']::after")).toContain('opacity: 0');
  });

  it('reduced motion shows and hides it at once', () => {
    expect(strip(tip).slice(strip(tip).indexOf('@media (prefers-reduced-motion: reduce)'))).toContain('transition: none');
  });
});

describe('the popover of the info button (the surface of #437)', () => {
  it('starts with the license line and is a ux-surface layer with shadow-lg', () => {
    expect(info.split('\n')[0]).toContain('Lucian UX/UI Prompt #437 · MIT License');
    const r = rule(info, '.popover');
    expect(r).toContain('background: var(--ux-surface)');
    expect(r).toContain('box-shadow: var(--shadow-lg)');
    expect(r).toMatch(/animation:\s*tip-in 350ms/);
  });
});
