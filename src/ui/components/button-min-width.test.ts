import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// SPEC 19.3: a button with a text label has a minimum width, a custom property of the component (not a Harold token), and the exempt ones turn it off.
const css = readFileSync(new URL('./button.module.css', import.meta.url), 'utf8');
const block = (selector: string): string => {
  const m = css.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('button minimum width', () => {
  it('md has 64 px and sm 56 px, through min-width', () => {
    expect(block('.button')).toMatch(/--button-min-width:\s*64px/);
    expect(block('.button')).toMatch(/min-width:\s*var\(--button-min-width\)/);
    expect(block('.sm')).toMatch(/--button-min-width:\s*56px/);
    expect(block('.sm')).toMatch(/min-width:\s*var\(--button-min-width\)/);
  });
  it('the icon button and the circle of the morph are exempt', () => {
    expect(block('.icon')).toMatch(/min-width:\s*0/);
    expect(block('.icon.sm')).toMatch(/min-width:\s*0/);
    expect(block(".morph:not([data-s='idle'])")).toMatch(/min-width:\s*0/);
  });
});
