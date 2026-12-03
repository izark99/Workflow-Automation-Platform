import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Wordmark } from './wordmark';

// The wordmark of Harold Lucian: the name in sans 800 beside a cyan disc, no logo mark (docs/DESIGN.md, "Wordmark").
const css = readFileSync(new URL('./wordmark.module.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector: string): string => {
  const m = css.match(new RegExp(`\\${selector}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('Wordmark', () => {
  it('shows the name and a disc that is hidden from screen readers and holds no icon', () => {
    const html = renderToStaticMarkup(<Wordmark>Data Flow</Wordmark>);
    expect(html).toContain('Data Flow');
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('<svg');
  });

  it('is sans 800, and the disc is a radius-full circle filled with ux-accent', () => {
    expect(rule('.brand')).toMatch(/font:\s*800\b/);
    expect(rule('.mark')).toContain('border-radius: var(--radius-full)');
    expect(rule('.mark')).toContain('background: var(--ux-accent)');
  });

  it('the sidebar, the sign-in and the change-password screens use it, with no copy of the old mark', () => {
    for (const f of ['../shell.tsx', '../sign-in.tsx', '../change-password.tsx']) {
      const text = readFileSync(new URL(f, import.meta.url), 'utf8');
      expect(text, f).toContain('<Wordmark');
      expect(text, f).not.toContain('styles.mark');
    }
  });
});
