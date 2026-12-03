import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The type styles of docs/DESIGN.md ("Type") exist in src/ui/type.css with the size, line height and weight of the table.
const read = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
const tokens = read('./tokens.css');
const typeCss = read('./type.css');
const globalCss = read('./global.css');

interface Row {
  style: string;
  size: string;
  line: string;
  weight: string;
  spacing: string | undefined;
}

// The authority is design/harold-lucian/tokens.json (T11.2). Weight 650 of the system is written as 600: @fontsource has no 650.
const snapshot = JSON.parse(read('../../design/harold-lucian/tokens.json')) as {
  type: { groups: Array<{ styles: Array<{ name: string; fontSize: string; lineHeight: string; fontWeight: number; letterSpacing?: string }> }> };
};

function tableRows(): Row[] {
  const wanted = ['h1', 'h2', 'h3', 'body', 'label', 'small', 'caption', 'mono'];
  return snapshot.type.groups
    .flatMap((g) => g.styles)
    .filter((s) => wanted.includes(s.name))
    .map((s) => ({ style: s.name, size: s.fontSize, line: s.lineHeight, weight: String(s.fontWeight === 650 ? 600 : s.fontWeight), spacing: s.letterSpacing }));
}

function variable(name: string): string {
  const m = tokens.match(new RegExp(`${name}\\s*:\\s*([^;]+);`));
  expect(m, name).not.toBeNull();
  return m![1]!.trim();
}

function ruleOf(style: string): string {
  const m = typeCss.match(new RegExp(`\\.type-${style}\\s*\\{([^}]*)\\}`));
  expect(m, `.type-${style} in type.css`).not.toBeNull();
  return m![1]!;
}

describe('type styles', () => {
  const rows = tableRows();

  it('the system has the eight styles of the app', () => {
    expect(rows.map((r) => r.style)).toEqual(['h1', 'h2', 'h3', 'body', 'label', 'small', 'caption', 'mono']);
  });

  it.each(rows)('$style has its size, line height and weight', ({ style, size, line, weight, spacing }) => {
    const rule = ruleOf(style);
    expect(rule).toContain(`font-size: var(--type-${style}-size)`);
    expect(rule).toContain(`line-height: var(--type-${style}-line-height)`);
    expect(rule).toContain(`font-weight: var(--type-${style}-weight)`);
    expect(variable(`--type-${style}-size`)).toBe(size);
    expect(variable(`--type-${style}-line-height`)).toBe(line);
    expect(variable(`--type-${style}-weight`)).toBe(weight);
    if (spacing) {
      expect(rule).toContain(`letter-spacing: var(--type-${style}-letter-spacing)`);
      expect(variable(`--type-${style}-letter-spacing`)).toBe(spacing);
    }
  });

  it('uses the mono family for mono and the sans family for every other style', () => {
    for (const { style } of rows) {
      expect(ruleOf(style)).toContain(`font-family: var(--family-${style === 'mono' ? 'mono' : 'sans'})`);
    }
  });

  it('has no class for a style that the system does not have (body-lg is gone)', () => {
    expect(typeCss).not.toContain('.type-body-lg');
    expect(tokens).not.toContain('--type-body-lg');
  });

  it('has no weight below 400', () => {
    for (const { weight } of rows) expect(Number(weight)).toBeGreaterThanOrEqual(400);
  });
});

describe('fonts', () => {
  it('the Harold families are the only font variables, and the page uses them', () => {
    expect(tokens).not.toMatch(/--font-(sans|mono)/);
    expect(globalCss).toContain('font-family: var(--family-sans)');
    expect(variable('--family-sans')).toMatch(/^"Be Vietnam Pro"/);
    expect(variable('--family-mono')).toMatch(/^"JetBrains Mono"/);
  });

  it('are loaded from @fontsource, in the weights and subsets of Phase 7, and from no host', () => {
    for (const w of [400, 500, 600, 700, 800]) {
      for (const subset of ['latin', 'vietnamese']) expect(globalCss).toContain(`@fontsource/be-vietnam-pro/${subset}-${w}.css`);
    }
    for (const w of [400, 500]) expect(globalCss).toContain(`@fontsource/jetbrains-mono/latin-${w}.css`);
    expect(globalCss).not.toContain('plus-jakarta');
    expect(read('../../index.html') + globalCss + typeCss).not.toMatch(/fonts\.(googleapis|gstatic)\.com|https?:\/\/[^'")\s]*font/i);
  });

  it('type.css is imported by global.css', () => {
    expect(globalCss).toContain("@import './type.css'");
  });
});
