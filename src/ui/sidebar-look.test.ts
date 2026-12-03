import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.10a: the sidebar and its items of Harold Lucian (Sidebar, #417), read from the stylesheet and the components.
const read = (n: string): string => readFileSync(new URL(n, import.meta.url), 'utf8');
const strip = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '');
const css = read('./sidebar.module.css');
const rule = (selector: string): string => {
  const m = strip(css).match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+="]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('the sidebar (#417)', () => {
  it('starts with the license line, in the stylesheet and in the nav group', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #417 · MIT License');
    expect(read('./nav-group.tsx').split('\n')[0]).toContain('Lucian UX/UI Prompt #417 · MIT License');
  });

  it('is a ux-surface panel with a ux-line edge, and the width of the rail moves on a spring', () => {
    expect(rule('.fill')).toContain('background: var(--ux-surface)');
    expect(rule('.nav')).toContain('border-right: 1px solid var(--ux-line)');
    expect(rule('.nav')).toMatch(/transition:\s*width 500ms/);
  });

  it('an item is 40 px, ux-ink-3 text that takes the ink; the current one has the accent icon and no fill of its own', () => {
    const l = rule('.link');
    expect(l).toContain('height: var(--control-md)');
    expect(l).toContain('color: var(--ux-ink-3)');
    expect(rule(".link[aria-current='page']")).toContain('color: var(--ux-ink)');
    expect(rule(".link[aria-current='page'] svg")).toContain('color: var(--ux-accent)');
    expect(strip(css)).not.toMatch(/\.link\[aria-current='page'\]\s*\{[^}]*background/);
  });

  it('one ux-accent-soft pill springs from item to item', () => {
    const p = rule('.pill');
    expect(p).toContain('background: var(--ux-accent-soft)');
    expect(p).toMatch(/transition:\s*transform 550ms cubic-bezier\(0\.3, 1\.45, 0\.5, 1\)/);
    expect(rule('.pill')).toContain('var(--y)');
  });

  it('reduced motion moves the pill and the rail at once', () => {
    const reduced = strip(css).slice(strip(css).indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('transition: none');
  });

  it('the shell has no copy of the old nav rules', () => {
    const shell = strip(read('./shell.module.css'));
    for (const c of ['.link {', '.railLink {', '.navRail {', '.fill {']) expect(shell).not.toContain(c);
  });
});
