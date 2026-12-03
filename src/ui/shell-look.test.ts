import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.10c: the account menu (Lucian #408), the page header and the content of the shell, read from the stylesheets.
const read = (n: string): string => readFileSync(new URL(n, import.meta.url), 'utf8');
const strip = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (css: string, selector: string): string => {
  const m = strip(css).match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+="]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};
const OLD = /var\(--(ink|ink-muted|primary|primary-hover|primary-text|primary-soft|on-primary|border|border-strong|surface-100|surface-200|surface-300|surface-overlay|neutral-fill|neutral-fill-hover|success|warning|danger|on-danger|info|accent|accent-soft|on-accent|scrim)\)/;

describe('no old token name in the shell and the page header', () => {
  it.each(['./shell.module.css', './account-menu.module.css', './components/page-header.module.css'])('%s', (f) => {
    expect(strip(read(f)).match(OLD)?.[0]).toBeUndefined();
  });
});

describe('the account menu (#408)', () => {
  const css = read('./account-menu.module.css');
  it('starts with the license line', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #408 · MIT License');
  });

  it('the popover of the rail is a ux-surface layer with shadow-lg that opens on a spring; the name is 14/650-ish ink, the role ux-ink-3', () => {
    const p = rule(css, '.userPopover');
    expect(p).toContain('background: var(--ux-surface)');
    expect(p).toContain('box-shadow: var(--shadow-lg)');
    expect(p).toMatch(/animation:\s*menu-in 350ms/);
    expect(rule(css, '.userName')).toContain('color: var(--ux-ink)');
    expect(rule(css, '.userRole')).toContain('color: var(--ux-ink-3)');
  });

  it('the avatar button of the rail gets the accent ring while the menu is open; the footer has a ux-line top edge', () => {
    expect(rule(css, ".railUser button[aria-expanded='true']")).toContain('var(--ux-accent)');
    expect(rule(css, '.user')).toContain('border-top: 1px solid var(--ux-line)');
  });

  it('reduced motion shows the menu at once', () => {
    expect(strip(css).slice(strip(css).indexOf('@media (prefers-reduced-motion: reduce)'))).toContain('animation: none');
  });
});

describe('the page header and the content', () => {
  it('the header is a 64 px ux-surface bar with a ux-line edge, and the crumbs are ux-ink-3', () => {
    const css = read('./components/page-header.module.css');
    const h = rule(css, '.header');
    expect(h).toContain('height: 64px');
    expect(h).toContain('background: var(--ux-surface)');
    expect(h).toContain('inset 0 -1px 0 var(--ux-line)');
    expect(rule(css, '.crumbs')).toContain('color: var(--ux-ink-3)');
  });

  it('the title is the Lucian h1 (28/38, 700) and the content is up to 1200 px with space-7 margins', () => {
    const g = read('./global.css');
    expect(rule(g, 'h1')).toContain('font-weight: var(--type-h1-weight)');
    expect(rule(g, 'h1')).toContain('line-height: var(--type-h1-line-height)');
    const m = rule(read('./shell.module.css'), '.main > :not(header):not([data-dialog-layer])');
    expect(m).toContain('max-width: calc(1200px + 2 * var(--space-7))');
    expect(m).toContain('padding-inline: var(--space-7)');
  });
});
