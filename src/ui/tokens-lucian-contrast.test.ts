import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Contrast of the Harold Lucian pairs in both themes (T11.1b, SPEC 18.2 item 3): 4.5:1 for text, 3:1 for the boundary of a control,
// the focus ring and a meaningful icon. A pair that fails is pinned in KNOWN_FAILURES with its measured ratio (and written to
// Blockers and "Needs Harold"); the token value is not changed. A new failure fails the test, and a fixed pair fails it too.

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

type Rgba = [number, number, number, number];

function tokensOf(theme: 'light' | 'dark'): Record<string, string> {
  const merged: Record<string, string> = {};
  const wanted = [':root', theme === 'light' ? ":root[data-theme='light']" : ":root[data-theme='dark']"];
  const all = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selectors: m[1]!.split(',').map((s) => s.trim()),
    body: m[2]!,
  }));
  for (const w of wanted) {
    for (const b of all) {
      if (!b.selectors.includes(w)) continue;
      for (const d of b.body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) merged[d[1]!] = d[2]!.trim();
    }
  }
  return merged;
}

function parse(value: string, tokens: Record<string, string>): Rgba {
  const v = value.trim();
  const alias = v.match(/^var\(--([\w-]+)\)$/);
  if (alias) return parse(tokens[`--${alias[1]}`]!, tokens);
  if (/^#[0-9a-f]{6}$/i.test(v)) {
    const n = parseInt(v.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const m = v.match(/^rgba?\(([^)]+)\)$/);
  if (!m) throw new Error(`Not a colour: ${value}`);
  const p = m[1]!.split(',').map((x) => Number(x.trim()));
  return [p[0]!, p[1]!, p[2]!, p[3] ?? 1];
}

function over(top: Rgba, bottom: Rgba): Rgba {
  const a = top[3];
  const mix = (i: 0 | 1 | 2): number => top[i] * a + bottom[i] * (1 - a);
  return [mix(0), mix(1), mix(2), a + bottom[3] * (1 - a)];
}

function lum(c: Rgba): number {
  const ch = c.slice(0, 3).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** Pairs that fail their target: key `theme: kind: fg on ground`, value the measured ratio (one decimal). */
const KNOWN_FAILURES: Record<string, number> = {
  'light: text: ux-ink-3 on ux-surface-3': 4.3,
  'light: text: ux-ink-3 on ux-accent-soft over ux-surface': 4.4,
  'light: text: ux-mint on ux-surface-3': 4.4,
  'light: text: ux-warn on ux-surface-3': 4.2,
  'light: text: ux-warn on ux-accent-soft over ux-surface': 4.4,
  'light: boundary: ux-line-2 on ux-page': 1.4,
  'light: boundary: ux-line-2 on ux-surface': 1.4,
  'light: boundary: ux-line-2 on ux-surface-2': 1.4,
  'dark: boundary: ux-line-2 on ux-page': 1.5,
  'dark: boundary: ux-line-2 on ux-surface': 1.6,
  'dark: boundary: ux-line-2 on ux-surface-2': 1.6,
};

describe.each(['light', 'dark'] as const)('Harold Lucian contrast, %s theme', (theme) => {
  const tokens = tokensOf(theme);
  const c = (name: string): Rgba => parse(tokens[`--${name}`]!, tokens);

  // Every ground a text or a control sits on. The tints are drawn over the solid card they belong to.
  const grounds: Array<[string, Rgba]> = [
    ['ux-page', c('ux-page')],
    ['ux-surface', c('ux-surface')],
    ['ux-surface-2', c('ux-surface-2')],
    ['ux-surface-3', c('ux-surface-3')],
    ['ux-accent-soft over ux-surface', over(c('ux-accent-soft'), c('ux-surface'))],
  ];

  const check = (kind: string, fg: string, ground: string, measured: number, target: number): void => {
    const key = `${theme}: ${kind}: ${fg} on ${ground}`;
    if (key in KNOWN_FAILURES) {
      expect(measured, key).toBeLessThan(target);
      expect(Math.round(measured * 10) / 10, key).toBe(KNOWN_FAILURES[key]);
    } else expect(measured, key).toBeGreaterThanOrEqual(target);
  };

  const TEXT = ['ux-ink', 'ux-ink-2', 'ux-ink-3', 'ux-accent', 'ux-accent-2', 'ux-mint', 'ux-warn', 'ux-danger'];
  const textCases = TEXT.flatMap((fg) => grounds.map(([name, g]) => [fg, name, g] as const));
  it.each(textCases)('text %s on %s is at least 4.5:1', (fg, name, ground) => {
    check('text', fg, name, ratio(over(c(fg), ground), ground), 4.5);
  });

  const FILLS: Array<[string, string]> = [
    ['ux-accent-ink', 'ux-accent'],
    ['ux-accent-ink', 'ux-mint'],
    ['ux-accent-ink', 'ux-danger'],
  ];
  it.each(FILLS)('text %s on the %s fill is at least 4.5:1', (fg, bg) => {
    check('fill', fg, bg, ratio(c(fg), c(bg)), 4.5);
  });

  // The boundary of a control: `ux-line-2` (the resting outline of the system) and `ux-ink-3` (what the build uses instead).
  const BOUNDARY_GROUNDS = grounds.filter(([n]) => ['ux-page', 'ux-surface', 'ux-surface-2'].includes(n));
  it.each(['ux-line-2', 'ux-ink-3'].flatMap((fg) => BOUNDARY_GROUNDS.map(([n, g]) => [fg, n, g] as const)))(
    'boundary %s on %s is at least 3:1',
    (fg, name, ground) => {
      check('boundary', fg, name, ratio(over(c(fg), ground), ground), 3);
    },
  );

  it.each(grounds)('the focus ring (ux-accent) on %s is at least 3:1', (name, ground) => {
    check('focus ring', 'ux-accent', name, ratio(c('ux-accent'), ground), 3);
  });

  it.each(grounds)('a meaningful icon (ux-ink-2) on %s is at least 3:1', (name, ground) => {
    check('icon', 'ux-ink-2', name, ratio(c('ux-ink-2'), ground), 3);
  });
});

it('the helper reads black on white as 21:1', () => {
  expect(ratio([0, 0, 0, 1], [255, 255, 255, 1])).toBeCloseTo(21, 6);
});
