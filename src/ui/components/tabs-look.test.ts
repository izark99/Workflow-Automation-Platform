import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.9a2: tabs (Lucian #416) and filter chips (Lucian #039), read from their stylesheets.
const read = (n: string): string => readFileSync(new URL(n, import.meta.url), 'utf8');
const strip = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (css: string, selector: string): string => {
  const m = strip(css).match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+="]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('tabs (#416)', () => {
  const css = read('./tabs.module.css');
  it('start with the license line, in the stylesheet and in the component', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #416 · MIT License');
    expect(read('./tabs.tsx').split('\n')[0]).toContain('Lucian UX/UI Prompt #416 · MIT License');
  });

  it('the list is a ux-surface-2 track whose thumb is a ux-surface card that stretches and catches up', () => {
    expect(rule(css, '.list')).toContain('background: var(--ux-surface-2)');
    const thumb = rule(css, '.thumb');
    expect(thumb).toContain('background: var(--ux-surface)');
    expect(thumb).toContain('left var(--tl');
    expect(thumb).toContain('right var(--tr');
    expect(thumb).toContain('var(--l');
  });

  it('a tab is 32 px, ux-ink-3 text, ux-ink when selected', () => {
    expect(rule(css, '.tab')).toContain('height: var(--control-sm)');
    expect(rule(css, '.tab')).toContain('color: var(--ux-ink-3)');
    expect(rule(css, ".tab[aria-selected='true']")).toContain('color: var(--ux-ink)');
  });

  it('the panel glides in, and reduced motion ends it', () => {
    expect(rule(css, '.panel')).toMatch(/animation:\s*panel-in/);
    const reduced = strip(css).slice(strip(css).indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('animation: none');
    expect(reduced).toContain('transition: none');
  });
});

describe('filter chips (#039)', () => {
  const css = read('./chips.module.css');
  it('start with the license line, in the stylesheet and in the component', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #039 · MIT License');
    expect(read('./chips.tsx').split('\n')[0]).toContain('Lucian UX/UI Prompt #039 · MIT License');
  });

  it('a group is a capsule track with one ux-ink pill that slides under the pressed chip', () => {
    expect(rule(css, '.chips')).toContain('border-radius: var(--radius-full)');
    const pill = rule(css, '.pill');
    expect(pill).toContain('background: var(--ux-ink)');
    expect(pill).toMatch(/transition:\s*transform 500ms var\(--ux-spring\)/);
    expect(rule(css, ".chips .chip[aria-pressed='true']")).toContain('color: var(--ux-page)');
  });

  it('a chip is a 32 px capsule, with its boundary in ux-ink-3 when it stands alone; pressed alone it is the ink pill', () => {
    const c = rule(css, '.chip');
    expect(c).toContain('height: var(--control-sm)');
    expect(c).toContain('border-radius: var(--radius-full)');
    expect(c).toContain('border: 1px solid var(--ux-ink-3)');
    expect(rule(css, ".chip[aria-pressed='true']")).toContain('background: var(--ux-ink)');
  });
});
