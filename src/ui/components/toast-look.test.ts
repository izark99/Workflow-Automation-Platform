import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.8a2: the look of the toast of Harold Lucian (Toast, #435), read from its stylesheet.
const css = readFileSync(new URL('./toast.module.css', import.meta.url), 'utf8');
const tsx = readFileSync(new URL('./toast.tsx', import.meta.url), 'utf8');
const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector: string): string => {
  const m = bare.match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+="]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('the toast (#435)', () => {
  it('starts with the license line, in the stylesheet and in the component', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #435 · MIT License');
    expect(tsx.split('\n')[0]).toContain('Lucian UX/UI Prompt #435 · MIT License');
  });

  it('a toast is a ux-surface card with shadow-lg, with no border stripe and no blur', () => {
    const t = rule('.toast');
    expect(t).toContain('background: var(--ux-surface)');
    expect(t).toContain('box-shadow: var(--shadow-lg)');
    expect(bare).not.toContain('backdrop-filter');
  });

  it('the toasts are a stack: each older one sits lower, smaller and fainter, and the stack fans out on hover or focus', () => {
    const t = rule('.toast');
    expect(t).toContain('var(--n)');
    expect(t).toContain('scale(');
    expect(rule('.region:hover .toast,\n.region:focus-within .toast')).toContain('var(--fan)');
  });

  it('a toast follows the pointer while it is dragged, and leaves sideways', () => {
    expect(rule(".toast[data-drag='true']")).toContain('transition: none');
    expect(rule('.toast')).toContain('var(--dx');
    expect(rule(".toast[data-closing='true']")).toContain('opacity: 0');
  });

  it('the check is a mint disc whose check draws itself', () => {
    expect(rule('.icon')).toContain('background: var(--ux-mint)');
    expect(rule('.icon path')).toContain('stroke-dasharray');
  });

  it('reduced motion ends every animation and transition', () => {
    const reduced = bare.slice(bare.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('animation: none');
    expect(reduced).toContain('transition: none');
  });
});
