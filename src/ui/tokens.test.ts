import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Contrast of every text and control pair in both themes (docs/DESIGN.md, "Tokens for both themes").
const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

function declarations(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

describe('the old token names are gone', () => {
  it('tokens.css defines no old name: no --color-*, --font-*, --radius-control, --radius-step, --radius-card, --size-* or --shadow-popover', () => {
    const defined = blocks(css).flatMap((b) => Object.keys(b.decls));
    expect(defined.filter((n) => OLD_NAME.test(n))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// Harold tokens (Phase 7, T7.1)
// ---------------------------------------------------------------------------------------------------------------------

interface HaroldColorToken {
  name: string;
  value: { dark: string; light: string };
}
interface HaroldTokens {
  color: { tokens: HaroldColorToken[] };
  type: {
    families: { sans: string; mono: string };
    groups: Array<{ styles: Array<{ name: string; fontSize: string; lineHeight: string; fontWeight: number; letterSpacing?: string }> }>;
  };
  spacing: { tokens: Array<{ name: string; value: string }> };
  radius: { tokens: Array<{ name: string; value: string }> };
  shadow: { tokens: Array<{ name: string; value: { dark: string; light: string } }> };
  size: { tokens: Array<{ name: string; value: string }> };
  blur: { tokens: Array<{ name: string; value: string }> };
}

const harold = JSON.parse(readFileSync(new URL('../../design/harold/tokens.json', import.meta.url), 'utf8')) as HaroldTokens;

interface Block {
  selectors: string[];
  decls: Record<string, string>;
}

function blocks(source: string): Block[] {
  const out: Block[] = [];
  for (const m of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1]!.replace(/\/\*[\s\S]*?\*\//g, '').trim();
    out.push({ selectors: selector.split(',').map((s) => s.trim()), decls: declarations(m[2]!) });
  }
  return out;
}

const SELECTOR = { light: ":root[data-theme='light']", dark: ":root[data-theme='dark']" } as const;

/** Every custom property that applies to a theme: plain `:root` first, then the theme selector. */
function allTokens(theme: 'light' | 'dark'): Record<string, string> {
  const merged: Record<string, string> = {};
  const all = blocks(css);
  for (const b of all) if (b.selectors.includes(':root')) Object.assign(merged, b.decls);
  for (const b of all) if (b.selectors.includes(SELECTOR[theme])) Object.assign(merged, b.decls);
  return merged;
}

/** Only whitespace is normalised: a formatter may write `rgba(15, 26, 43, 0.08)` for `rgba(15,26,43,0.08)`. */
function norm(value: string): string {
  return value.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ',').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();
}

function expectedHarold(): Record<string, string> {
  const ref = (s: string): string => (/^\{(.+)\}$/.test(s) ? `var(--${s.slice(1, -1)})` : s);
  const out: Record<string, string> = {};
  out['--family-sans'] = harold.type.families.sans;
  out['--family-mono'] = harold.type.families.mono;
  // The --type-* styles are the Lucian ones from T11.2 (src/ui/tokens-lucian.test.ts and type.test.ts check them).
  for (const k of ['size'] as const) {
    for (const t of harold[k].tokens) out[`--${t.name}`] = ref(t.value);
  }
  // The colours of Spatial are aliases of the Lucian tokens from T11.3b (tokens-lucian.test.ts checks the aliases).
  // The shadows are the Lucian ones from T11.4 and the blur tokens are gone (no-glass.test.ts, tokens-lucian.test.ts).
  return out;
}

describe.each(['light', 'dark'] as const)('Harold tokens, %s theme: parity with design/harold/tokens.json', (theme) => {
  const actual = allTokens(theme);
  const expected = expectedHarold();

  it('has every token of the snapshot', () => {
    const missing = Object.keys(expected).filter((name) => !(name in actual));
    expect(missing).toEqual([]);
  });

  it('has the same value for every token', () => {
    const different = Object.entries(expected)
      .filter(([name]) => name in actual && norm(actual[name]!) !== norm(expected[name]!))
      .map(([name, value]) => `${name}: css has "${actual[name]}", snapshot has "${value}"`);
    expect(different).toEqual([]);
  });
});

/** The widths of the panels (layout, not design tokens). */
const LAYOUT_NAME = /^--layout-(sidebar|step-list|settings|header)$/;
/** The Lucian tokens and motion variables (Phase 11): src/ui/tokens-lucian.test.ts keeps them equal to the snapshot. */
const LUCIAN_NAME = /^--(ux-|type-|space-\d$|radius-(sm|md|lg|xl|full)$|shadow-(sm|lg)$)/;

describe('Harold tokens: nothing in tokens.css claims to be a Harold token and is not', () => {
  it('every custom property is a token of the snapshot, a --ux-* token of Phase 11 or a --layout-* width', () => {
    const known = new Set([...Object.keys(expectedHarold()), ...harold.color.tokens.map((t) => `--${t.name}`)]);
    const strays = new Set<string>();
    for (const b of blocks(css)) {
      for (const name of Object.keys(b.decls)) {
        if (!known.has(name) && !LAYOUT_NAME.test(name) && !LUCIAN_NAME.test(name)) strays.add(name);
      }
    }
    expect([...strays]).toEqual([]);
  });

  it('the theme-independent tokens are in plain :root, so a page with no data-theme still has them', () => {
    const plain: Record<string, string> = {};
    for (const b of blocks(css)) if (b.selectors.includes(':root') && b.selectors.length === 1) Object.assign(plain, b.decls);
    for (const k of ['size'] as const) {
      for (const t of harold[k].tokens) expect(plain, `--${t.name}`).toHaveProperty(`--${t.name}`);
    }
    expect(plain).toHaveProperty('--family-sans');
    
  });
});

// The contrast of the colours is tested for Harold Lucian in tokens-lucian-contrast.test.ts (T11.1b). The Spatial pairs on the scene
// are gone with the scene (T11.3b): the old names are aliases of the Lucian tokens now (tokens-lucian.test.ts).

// ---- inventory of the old names ----------------------------------------------------------------------------------------

/** Names of Phases 2 to 6 and the colour names of Harold Spatial (aliases until T11.17, gone now): no file may read one. */
const OLD_NAME = /^--(ink|ink-muted|primary|primary-hover|primary-text|primary-soft|on-primary|border|border-strong|surface-100|surface-200|surface-300|surface-overlay|neutral-fill|neutral-fill-hover|success|warning|danger|on-danger|info|accent|accent-soft|on-accent|scrim|scene-\d+|scene-glow-(blue|warm))$|^--(color-|font-|radius-(control|step|card)$|size-(button|button-compact|sidebar|step-list|settings|builder-header)$|shadow-popover$)/;

const OLD_NAMES_IN_USE: string[] = [];

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(css|ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('inventory of the old token names that the code still reads', () => {
  const here = fileURLToPath(new URL('.', import.meta.url));
  const files = sourceFiles(join(here, '..')).filter((f) => !f.endsWith(join('ui', 'tokens.css')) && !f.endsWith('tokens.test.ts'));
  const used = new Set<string>();
  for (const file of files) {
    for (const m of readFileSync(file, 'utf8').matchAll(/var\((--[\w-]+)/g)) if (OLD_NAME.test(m[1]!)) used.add(m[1]!);
  }

  it('finds no old name in a CSS module or in a component: the list is empty (T7.17)', () => {
    expect([...used].sort()).toEqual(OLD_NAMES_IN_USE);
  });
});

// ---- the code reads Harold tokens only -------------------------------------------------------------------------------------

function appFiles(extensions: RegExp): string[] {
  const here = fileURLToPath(new URL('.', import.meta.url));
  return sourceFiles(join(here, '..')).filter((f) => extensions.test(f) && !f.endsWith(join('ui', 'tokens.css')) && !f.endsWith(join('builder', 'print-paper.css')) && !/\.test\.tsx?$/.test(f) && !f.includes(join('i18n', 'messages')));
}

describe('colours, radii, shadows and spacing come from the tokens', () => {
  const styleFiles = appFiles(/\.(css|tsx)$/);

  it('no raw colour outside tokens.css (no #hex, rgb(), rgba(), hsl())', () => {
    const found: string[] = [];
    for (const f of styleFiles) {
      // icons.tsx holds path data, which has no colour; strings of the catalog are not read here.
      // The license line of a Lucian element names its id (`#438`), which is not a colour.
      const text = readFileSync(f, 'utf8').replace(/Lucian UX\/UI Prompt #\d+[^\n]*/g, '');
      for (const m of text.matchAll(/#[0-9a-fA-F]{3,8}\b(?![\w-])|\brgba?\(|\bhsla?\(/g)) found.push(`${f.split('/src/')[1]}: ${m[0]}`);
    }
    expect(found).toEqual([]);
  });

  it('no raw border radius or box shadow outside tokens.css (a file that holds a Lucian element keeps the radii and shadows of the element)', () => {
    const found: string[] = [];
    for (const f of styleFiles) {
      const text = readFileSync(f, 'utf8');
      if (/^(\/\*|\/\/) Lucian UX\/UI Prompt #\d+ · MIT License/.test(text)) continue;
      for (const m of text.matchAll(/border-radius:\s*([^;]+);|borderRadius:\s*([^,}]+)/g)) {
        const value = (m[1] ?? m[2] ?? '').trim();
        if (!/^(var\(--radius-(sm|md|lg|xl|full)\)|0|inherit|50%)$/.test(value.replace(/['"]/g, ''))) found.push(`${f.split('/src/')[1]}: border-radius ${value}`);
      }
      for (const m of text.matchAll(/box-shadow:\s*([^;]+);/g)) {
        const value = m[1]!.trim();
        // a hairline or a ring built from tokens is fine; a shadow with a length and no variable is a raw one
        if (/\d+px/.test(value) && !/var\(--/.test(value)) found.push(`${f.split('/src/')[1]}: box-shadow ${value}`);
      }
    }
    expect(found).toEqual([]);
  });

  it('no 20 px, 10 px or 40 px padding, margin or gap in a CSS module (the scale is 4, 8, 12, 16, 24, 32, 48, 64)', () => {
    const found: string[] = [];
    for (const f of appFiles(/\.css$/)) {
      const text = readFileSync(f, 'utf8');
      // A file that holds a Lucian element keeps the sizes of the element (CLAUDE.md).
      if (/^(\/\*|\/\/) Lucian UX\/UI Prompt #\d+ · MIT License/.test(text)) continue;
      for (const m of text.matchAll(/(?:padding|margin|gap)[\w-]*:\s*([^;]+);/g)) {
        for (const n of m[1]!.matchAll(/(?<![\w.-])(\d+(?:\.\d+)?)px/g)) {
          if (![0, 1, 2, 4, 8, 12, 16, 24, 32, 48, 64].includes(Number(n[1]))) found.push(`${f.split('/src/')[1]}: ${m[0].trim()}`);
        }
      }
    }
    expect(found).toEqual([]);
  });
});
