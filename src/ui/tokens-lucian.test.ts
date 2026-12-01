import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Parity of src/ui/tokens.css with the Harold Lucian snapshot (T11.1, SPEC 18.2). tokens.test.ts keeps checking the Spatial names
// that the code still reads (aliases until T11.17); this file checks the Lucian side.

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

interface LucianTokens {
  color: { tokens: Array<{ name: string; value: { light: string; dark: string } }> };
  type: {
    families: { sans: string; mono: string };
    groups: Array<{ styles: Array<{ name: string; fontSize: string; lineHeight: string; fontWeight: number; letterSpacing?: string }> }>;
  };
  spacing: { tokens: Array<{ name: string; value: string }> };
  radius: { tokens: Array<{ name: string; value: string }> };
  shadow: { tokens: Array<{ name: string; value: { light: string; dark: string } }> };
  size: { tokens: Array<{ name: string; value: string }> };
}

const lucian = JSON.parse(readFileSync(new URL('../../design/harold-lucian/tokens.json', import.meta.url), 'utf8')) as LucianTokens;
const spatial = JSON.parse(readFileSync(new URL('../../design/harold/tokens.json', import.meta.url), 'utf8')) as LucianTokens;

interface Block {
  selectors: string[];
  decls: Record<string, string>;
}

function blocks(source: string): Block[] {
  const out: Block[] = [];
  for (const m of source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const decls: Record<string, string> = {};
    for (const d of m[2]!.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) decls[d[1]!] = d[2]!.trim();
    out.push({ selectors: m[1]!.split(',').map((s) => s.trim()), decls });
  }
  return out;
}

const SELECTOR = { light: ":root[data-theme='light']", dark: ":root[data-theme='dark']" } as const;

function allTokens(theme: 'light' | 'dark'): Record<string, string> {
  const merged: Record<string, string> = {};
  const all = blocks(css);
  for (const b of all) if (b.selectors.includes(':root')) Object.assign(merged, b.decls);
  for (const b of all) if (b.selectors.includes(SELECTOR[theme])) Object.assign(merged, b.decls);
  return merged;
}

/** Only whitespace is normalised. */
function norm(value: string): string {
  return value.replace(/\s+/g, ' ').replace(/\s*,\s*/g, ',').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();
}

function expected(t: LucianTokens, theme: 'light' | 'dark'): Record<string, string> {
  const ref = (s: string): string => (/^\{(.+)\}$/.test(s) ? `var(--${s.slice(1, -1)})` : s);
  const out: Record<string, string> = {};
  out['--family-sans'] = t.type.families.sans;
  out['--family-mono'] = t.type.families.mono;
  for (const g of t.type.groups) {
    for (const s of g.styles) {
      out[`--type-${s.name}-size`] = s.fontSize;
      out[`--type-${s.name}-line-height`] = s.lineHeight;
      out[`--type-${s.name}-weight`] = String(s.fontWeight === 650 && t === lucian ? 600 : s.fontWeight); // 650 is written as 600 (T11.2)
      if (s.letterSpacing) out[`--type-${s.name}-letter-spacing`] = s.letterSpacing;
    }
  }
  for (const k of ['spacing', 'radius', 'size'] as const) for (const x of t[k].tokens) out[`--${x.name}`] = ref(x.value);
  for (const x of t.color.tokens) out[`--${x.name}`] = ref(x.value[theme]);
  for (const x of t.shadow.tokens) out[`--${x.name}`] = x.value[theme];
  return out;
}

/**
 * Names that Harold Spatial and Harold Lucian both define with different values. Writing the Lucian value now would change the
 * look of screens that are not restyled yet and break rules that are pinned to the Spatial numbers, so tokens.css keeps the
 * Spatial value until the task that owns the name (decision D150). The owner deletes its entries here in its own commit.
 */
const DEFERRED: Array<{ match: RegExp; owner: string }> = [
  { match: /^--shadow-(sm|lg)$/, owner: 'T11.4' },
  { match: /^--radius-(md|xl)$/, owner: 'T11.9a' },
  { match: /^--space-(5|8)$/, owner: 'T11.10' },
];

const deferred = (name: string): boolean => DEFERRED.some((d) => d.match.test(name));

describe.each(['light', 'dark'] as const)('Harold Lucian tokens, %s theme: parity with design/harold-lucian/tokens.json', (theme) => {
  const actual = allTokens(theme);
  const want = expected(lucian, theme);
  const live = Object.entries(want).filter(([name]) => !deferred(name));

  it('has every token of the snapshot that is not deferred', () => {
    expect(live.filter(([name]) => !(name in actual)).map(([name]) => name)).toEqual([]);
  });

  it('has the same value for every token that is not deferred', () => {
    const different = live
      .filter(([name]) => name in actual && norm(actual[name]!) !== norm(want[name]!))
      .map(([name, value]) => `${name}: css has "${actual[name]}", snapshot has "${value}"`);
    expect(different).toEqual([]);
  });

  it('every deferred name keeps its Spatial value, and the Lucian value really differs (a stale entry fails)', () => {
    const old = expected(spatial, theme);
    const problems: string[] = [];
    for (const name of Object.keys(want).filter(deferred)) {
      if (name in old && norm(actual[name] ?? '') !== norm(old[name]!)) problems.push(`${name}: css has "${actual[name]}", Spatial has "${old[name]}"`);
    }
    for (const d of DEFERRED) {
      const differing = Object.keys(want).filter((n) => d.match.test(n) && n in old && norm(old[n]!) !== norm(want[n]!));
      if (differing.length === 0) problems.push(`${d.match} (${d.owner}): no name differs between the snapshots, remove it from DEFERRED`);
    }
    expect(problems).toEqual([]);
  });

  it('the Lucian tokens of the system are all colour names that start with ux- or chart-', () => {
    const odd = lucian.color.tokens.map((x) => x.name).filter((n) => !/^(ux-|chart-)/.test(n));
    expect(odd).toEqual([]);
  });
});

describe('Harold Lucian motion variables', () => {
  const core = readFileSync(new URL('../../design/harold-lucian/components/core.css', import.meta.url), 'utf8');
  const plain: Record<string, string> = {};
  for (const b of blocks(css)) if (b.selectors.includes(':root') && b.selectors.length === 1) Object.assign(plain, b.decls);

  it.each(['--ux-ease', '--ux-spring'])('%s is in plain :root with the value of core.css', (name) => {
    const m = core.match(new RegExp(`${name}:\\s*([^;]+);`));
    expect(m, `${name} in core.css`).not.toBeNull();
    expect(plain[name] && norm(plain[name]!)).toBe(norm(m![1]!));
  });
});

describe('deferrals are owned by a task of Phase 11', () => {
  it('lists each owner once per pattern and no pattern matches nothing', () => {
    const names = [...Object.keys(expected(lucian, 'light'))];
    for (const d of DEFERRED) expect(names.filter((n) => d.match.test(n)).length, `${d.owner} ${d.match}`).toBeGreaterThan(0);
  });
});

// The names of Harold Spatial that the code still reads are aliases of the Lucian tokens (docs/DESIGN.md, "Mapping of the names of
// Phase 7"). T11.17 removes them with their last use.
describe('the Spatial colour names are aliases of Lucian tokens (T11.3b)', () => {
  const plain: Record<string, string> = {};
  for (const b of blocks(css)) if (b.selectors.includes(':root') && b.selectors.length === 1) Object.assign(plain, b.decls);
  const light = allTokens('light');

  it('each Spatial colour name is defined once, in plain :root, and points at a --ux-* token (or is transparent / white)', () => {
    const names = spatial.color.tokens.map((t) => t.name).filter((n) => !/^chart-/.test(n));
    const bad = names.filter((n) => !(`--${n}` in plain) || !/(--ux-|^transparent$|^#ffffff$)/.test(plain[`--${n}`]!));
    expect(bad).toEqual([]);
  });

  it('no Spatial colour name is declared again inside a theme block', () => {
    const names = new Set(spatial.color.tokens.map((t) => `--${t.name}`));
    const themed = blocks(css)
      .filter((b) => b.selectors.some((x) => x.includes('data-theme')))
      .flatMap((b) => Object.keys(b.decls))
      .filter((n) => names.has(n) && !/^--chart-/.test(n));
    expect(themed).toEqual([]);
  });

  it('there is no scene: no gradient and no glow in the page', () => {
    expect(plain['--scene-glow-blue']).toBe('transparent');
    expect(plain['--scene-glow-warm']).toBe('transparent');
    expect(light['--scene-100']).toBe('var(--ux-page)');
    const global = readFileSync(new URL('./global.css', import.meta.url), 'utf8');
    expect(global).not.toMatch(/gradient\(|body::before/);
    expect(global).toContain('background-color: var(--ux-page)');
  });
});
