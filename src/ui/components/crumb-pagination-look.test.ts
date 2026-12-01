import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.9a4: breadcrumbs (Lucian #415) and pagination (Lucian #449), read from their stylesheets and components.
const read = (n: string): string => readFileSync(new URL(n, import.meta.url), 'utf8');
const strip = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (css: string, selector: string): string => {
  const m = strip(css).match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+="]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('breadcrumb link (#415)', () => {
  const css = read('./crumb-link.module.css');
  it('starts with the license line, in the stylesheet and in the component', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #415 · MIT License');
    expect(read('./crumb-link.tsx').split('\n')[0]).toContain('Lucian UX/UI Prompt #415 · MIT License');
  });

  it('is a 24 px text link in ux-ink-3 that takes the ink and a ux-surface-2 pill on hover', () => {
    const c = rule(css, '.crumb');
    expect(c).toContain('height: 24px');
    expect(c).toContain('color: var(--ux-ink-3)');
    const h = rule(css, '.crumb:hover');
    expect(h).toContain('color: var(--ux-ink)');
    expect(h).toContain('background: var(--ux-surface-2)');
  });
});

describe('pagination (#449)', () => {
  const css = read('./pagination.module.css');
  it('starts with the license line, in the stylesheet and in the component', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #449 · MIT License');
    expect(read('./pagination.tsx').split('\n')[0]).toContain('Lucian UX/UI Prompt #449 · MIT License');
  });

  it('is a ux-surface track of 32 px controls with one ux-ink pill that slides to the current page on a spring', () => {
    expect(rule(css, '.nav')).toContain('background: var(--ux-surface)');
    expect(rule(css, '.arrow')).toContain('height: var(--control-sm)');
    expect(rule(css, '.number')).toContain('height: var(--control-sm)');
    const pill = rule(css, '.pill');
    expect(pill).toContain('background: var(--ux-ink)');
    expect(pill).toMatch(/transition:\s*transform 550ms var\(--ux-spring\)/);
    expect(rule(css, ".number[aria-current='page']")).toContain('color: var(--ux-page)');
    expect(rule(css, '.arrow:disabled')).toContain('opacity: 0.3');
  });

  it('reduced motion moves the pill at once', () => {
    const reduced = strip(css).slice(strip(css).indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('transition: none');
  });

  it('the Admin texts and the reference table grid use it, and their own Previous and Next buttons are gone', () => {
    for (const f of ['../screens/admin-texts.tsx', '../screens/reference-tables.tsx']) {
      const text = read(f);
      expect(text, f).toContain('<Pagination');
      expect(text, f).not.toMatch(/disabled=\{(page <= 0|range\.page === 0)\}/);
    }
  });
});
