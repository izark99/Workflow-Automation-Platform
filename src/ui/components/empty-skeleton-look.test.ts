import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.9a3: the skeleton (Lucian #439) and the empty state (Lucian #440), read from their stylesheets and components.
const read = (n: string): string => readFileSync(new URL(n, import.meta.url), 'utf8');
const strip = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (css: string, selector: string): string => {
  const m = strip(css).match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+="]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('skeleton (#439)', () => {
  const css = read('./skeleton.module.css');
  it('starts with the license line, in the stylesheet and in the component', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #439 · MIT License');
    expect(read('./skeleton.tsx').split('\n')[0]).toContain('Lucian UX/UI Prompt #439 · MIT License');
  });

  it('the blocks are ux-surface-3 with a sheen that sweeps over them in 1.25 s, and there is no gradient', () => {
    expect(rule(css, '.bar')).toContain('background: var(--ux-surface-3)');
    expect(rule(css, '.bar::after')).toMatch(/animation:\s*shimmer 1250ms/);
    expect(strip(css)).not.toContain('gradient');
    expect(rule(css, '.box')).toContain('background: var(--ux-surface)');
  });

  it('reduced motion shows the blocks at rest', () => {
    const reduced = strip(css).slice(strip(css).indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('animation: none');
    expect(reduced).not.toContain('!important');
  });
});

describe('empty state (#440)', () => {
  const css = read('./empty-state.module.css');
  const tsx = read('./empty-state.tsx');
  it('starts with the license line, in the stylesheet and in the component', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #440 · MIT License');
    expect(tsx.split('\n')[0]).toContain('Lucian UX/UI Prompt #440 · MIT License');
  });

  it('the folder is drawn only when the screen asks for it, and every other empty state keeps its icon tile', () => {
    expect(tsx).toContain("illustration === 'folder'");
    expect(tsx).toContain('<Icon name="inbox"');
    for (const f of ['../screens/flows.tsx', '../screens/reference-tables.tsx']) expect(read(f)).toContain('illustration="folder"');
    expect(read('../screens/admin.tsx')).not.toContain('illustration=');
  });

  it('the folder floats and its sparkles twinkle, with a shadow that follows; the colours are tokens', () => {
    expect(rule(css, '.folder')).toMatch(/animation:\s*float 3200ms/);
    expect(rule(css, '.folder .spark')).toMatch(/animation:\s*twinkle 2400ms/);
    expect(rule(css, '.folder .back')).toContain('var(--ux-accent)');
    expect(rule(css, '.folder .front')).toContain('fill: var(--ux-accent)');
  });

  it('reduced motion shows the folder at rest', () => {
    const reduced = strip(css).slice(strip(css).indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('animation: none');
  });
});
