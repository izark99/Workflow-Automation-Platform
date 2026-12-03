import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.8a1: the look of the dialog of Harold Lucian (ConfirmDialog, #436), read from its stylesheet.
const css = readFileSync(new URL('./dialog.module.css', import.meta.url), 'utf8');
const tsx = readFileSync(new URL('./dialog.tsx', import.meta.url), 'utf8');
const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector: string): string => {
  const m = bare.match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+="]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('the dialog (#436)', () => {
  it('starts with the license line, in the stylesheet and in the component', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #436 · MIT License');
    expect(tsx.split('\n')[0]).toContain('Lucian UX/UI Prompt #436 · MIT License');
  });

  it('the panel is ux-surface with radius-lg and shadow-lg, with no blur and no glass', () => {
    const d = rule('.dialog');
    expect(d).toContain('background: var(--ux-surface)');
    expect(d).toContain('border-radius: var(--radius-lg)');
    expect(d).toContain('box-shadow: var(--shadow-lg)');
    expect(bare).not.toContain('backdrop-filter');
  });

  it('the scrim is ux-shadow-strong, and the panel enters on a spring in 500 ms and leaves in 170 ms', () => {
    expect(rule('.backdrop')).toContain('background: var(--ux-shadow-strong)');
    expect(rule('.dialog')).toMatch(/animation:\s*dialog-in 500ms cubic-bezier\(0\.3, 1\.45, 0\.5, 1\)/);
    expect(rule(".backdrop[data-closing='true'] .dialog")).toMatch(/animation:\s*dialog-out 170ms/);
  });

  it('the trash of a delete confirmation is a danger tile whose lid, document and bin move once', () => {
    expect(rule('.trash')).toContain('var(--ux-danger)');
    expect(rule('.trash .lid')).toMatch(/animation:\s*lid/);
    expect(rule('.trash .doc')).toMatch(/animation:\s*doc/);
    expect(rule('.trash .bin')).toMatch(/animation:\s*bin/);
    expect(tsx).toContain("tone === 'delete'");
  });

  it('reduced motion shows only the fades and the trash at rest', () => {
    const reduced = bare.slice(bare.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('animation-name: fade-in');
    expect(reduced).toMatch(/\.trash[\s\S]*animation: none/);
  });
});
