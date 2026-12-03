import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// T11.7a2: the look of the checkbox and the switch of Harold Lucian (SelectionControls, #433), read from the stylesheet.
const css = readFileSync(new URL('./checkbox.module.css', import.meta.url), 'utf8');
const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
const rule = (selector: string): string => {
  const m = bare.match(new RegExp(`(?:^|\\})\\s*${selector.replace(/[.[\]()':*>+]/g, '\\$&')}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![1]!;
};

describe('the checkbox and the switch (#433)', () => {
  it('start with the license line', () => {
    expect(css.split('\n')[0]).toContain('Lucian UX/UI Prompt #433 · MIT License');
  });

  it('the box is 18 px on ux-surface-2 with the boundary in ux-ink-3', () => {
    const r = rule('.box');
    expect(r).toContain('width: 18px');
    expect(r).toContain('height: 18px');
    expect(r).toContain('border: 1.5px solid var(--ux-ink-3)');
    expect(r).toContain('var(--ux-surface-2)');
  });

  it('a checked box is the accent fill, bounces, and its check draws itself', () => {
    const r = rule(".checkbox[aria-checked='true'] .box");
    expect(r).toContain('background: var(--ux-accent)');
    expect(rule(".box[data-bounce='true']")).toMatch(/animation:\s*bounce 500ms/);
    expect(bare).toMatch(/@keyframes bounce/);
    expect(rule(".checkbox[aria-checked='true'] .box path")).toContain('stroke-dashoffset: 0');
    expect(rule('.box path')).toContain('stroke-dasharray');
  });

  it('a pressed box squishes', () => {
    expect(rule('.checkbox:active:not(:disabled) .box')).toContain('transform: scale(0.88)');
  });

  it('the switch is a 40 x 24 px track whose thumb stretches while it is pressed', () => {
    const track = rule('.track');
    expect(track).toContain('width: 40px');
    expect(track).toContain('height: 24px');
    expect(track).toContain('var(--ux-ink-3)');
    expect(rule('.track:active:not(:disabled)::after')).toContain('width: 25px');
    expect(rule(".track[aria-checked='true']:active:not(:disabled)::after")).toContain('translateX(9px)');
    expect(rule(".track[aria-checked='true']")).toContain('background: var(--ux-accent)');
  });

  it('disabled is 40 % opacity, and reduced motion ends every animation', () => {
    expect(rule('.checkbox:disabled')).toContain('opacity: 0.4');
    expect(rule('.track:disabled')).toContain('opacity: 0.4');
    const reduced = bare.slice(bare.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('animation: none');
    expect(reduced).toContain('transition: none');
  });
});
