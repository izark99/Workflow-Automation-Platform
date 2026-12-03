import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.9a1: card, badge, alerts and progress bar of Harold Lucian, read from their stylesheets.
const read = (n: string): string => readFileSync(new URL(n, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (css: string, selector: string): string => {
  const m = css.match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+="]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};
const OLD = /var\(--(ink|ink-muted|primary|primary-hover|primary-text|primary-soft|on-primary|border|border-strong|surface-100|surface-200|surface-300|surface-overlay|neutral-fill|neutral-fill-hover|success|warning|danger|on-danger|info|accent|accent-soft|on-accent|scrim|scene-\d+)\)/;

const FILES = ['./card.module.css', './badge.module.css', './quiet-warning.module.css', './states.module.css', './progress.module.css'];

describe('display components use the Harold Lucian tokens only', () => {
  it.each(FILES)('%s has no old token name', (f) => {
    expect(read(f).match(OLD)?.[0]).toBeUndefined();
  });
});

describe('card', () => {
  it('is a ux-surface card with shadow-sm and radius-lg, with no border of its own', () => {
    const c = rule(read('./card.module.css'), '.card');
    expect(c).toContain('background: var(--ux-surface)');
    expect(c).toContain('box-shadow: var(--shadow-sm)');
    expect(c).toContain('border-radius: var(--radius-lg)');
    expect(c).toContain('padding: var(--space-5)');
    expect(c).not.toMatch(/border:\s*1px/);
  });
});

describe('badge', () => {
  const css = read('./badge.module.css');
  it('is a 22 px capsule', () => {
    const b = rule(css, '.badge');
    expect(b).toContain('height: 22px');
    expect(b).toContain('border-radius: var(--radius-full)');
  });

  it('a status tone has its colour as text and a ring of it, with no tint (the tint fails 4.5:1 on a hovered row); Draft (accent) is ux-accent-2', () => {
    for (const [name, token] of [['success', 'mint'], ['warning', 'warn'], ['danger', 'danger']] as const) {
      const r = rule(css, `.${name}`);
      expect(r).toContain(`color: var(--ux-${token})`);
      expect(r).toContain(`inset 0 0 0 1px color-mix(in srgb, var(--ux-${token})`);
      expect(r).toContain('background: transparent');
    }
    expect(rule(css, '.accent')).toContain('var(--ux-accent-2)');
    expect(rule(css, '.soft')).toContain('var(--ux-accent-soft)');
  });
});

describe('alerts and progress bar', () => {
  it('a quiet warning is on ux-surface-2 with the warn icon', () => {
    const css = read('./quiet-warning.module.css');
    expect(rule(css, '.warning')).toContain('var(--ux-surface-2)');
    expect(rule(css, '.warning svg')).toContain('var(--ux-warn)');
  });

  it('an error message has the danger border, the surface and the danger icon', () => {
    const css = read('./states.module.css');
    const e = rule(css, '.error');
    expect(e).toContain('border: 1px solid var(--ux-danger)');
    expect(e).toContain('background: var(--ux-surface)');
    expect(rule(css, '.error svg')).toContain('var(--ux-danger)');
  });

  it('the progress bar is a ux-surface-3 track with an accent fill that grows over 260 ms', () => {
    const css = read('./progress.module.css');
    expect(rule(css, '.track')).toContain('background: var(--ux-surface-3)');
    expect(rule(css, '.fill')).toContain('background: var(--ux-accent)');
    expect(rule(css, '.fill')).toMatch(/transition:\s*width 260ms/);
  });
});
