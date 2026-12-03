import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.9b: the table of Harold Lucian (the look of Lucian #227, without its live data), read from the stylesheets.
const read = (n: string): string => readFileSync(new URL(n, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (css: string, selector: string): string => {
  const m = css.match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+="]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};
const OLD = /var\(--(ink|ink-muted|primary|primary-hover|primary-text|primary-soft|on-primary|border|border-strong|surface-100|surface-200|surface-300|surface-overlay|neutral-fill|neutral-fill-hover|success|warning|danger|on-danger|info|accent|accent-soft|on-accent|scrim)\)/;

describe('table', () => {
  const css = read('./table.module.css');
  it('has no old token name, here and in the preview table', () => {
    expect(css.match(OLD)?.[0]).toBeUndefined();
    expect(read('./preview-table.module.css').match(OLD)?.[0]).toBeUndefined();
  });

  it('the header row is on ux-surface-2 in ux-ink-3 text, sticky, with a ux-line divider', () => {
    const th = rule(css, '.th');
    expect(th).toContain('background: var(--ux-surface-2)');
    expect(th).toContain('color: var(--ux-ink-3)');
    expect(th).toContain('position: sticky');
    expect(th).toContain('border-bottom: 1px solid var(--ux-line)');
    expect(th).toContain('height: 41px');
  });

  it('a row is 44 px plus a ux-line divider (dense 36), and a row under the pointer is ux-surface-2 (ux-surface-3 fails the contrast of the status badges)', () => {
    expect(rule(css, '.td')).toContain('height: 45px');
    expect(rule(css, '.td')).toContain('border-bottom: 1px solid var(--ux-line)');
    expect(rule(css, '.dense .td')).toContain('height: 37px');
    expect(rule(css, '.tr:hover .td')).toContain('background: var(--ux-surface-2)');
  });

  it('numbers are right-aligned in tabular figures, and the reduced motion rule stops the fade of the hover', () => {
    const r = rule(css, '.right');
    expect(r).toContain('text-align: right');
    expect(r).toContain('tabular-nums');
    expect(css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))).toContain('transition: none');
  });

  it('the row numbers of the preview table are on ux-surface-2', () => {
    expect(rule(read('./preview-table.module.css'), '.number.number')).toContain('background: var(--ux-surface-2)');
  });
});
