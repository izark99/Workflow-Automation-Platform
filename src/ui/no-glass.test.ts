import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T11.4: there is no glass in the app's own UI (SPEC 18.1): no backdrop filter, no blur token, no scene, no glass class.
const root = fileURLToPath(new URL('..', import.meta.url));

function files(dir: string, ext: RegExp): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...files(full, ext));
    else if (ext.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(full);
  }
  return out;
}

const strip = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '');
const css = files(root, /\.css$/).map((f) => ({ f: f.replace(root, ''), text: strip(readFileSync(f, 'utf8')) }));

describe('no glass', () => {
  it('glass.css is gone and global.css does not import it', () => {
    expect(existsSync(new URL('./glass.css', import.meta.url))).toBe(false);
    expect(readFileSync(new URL('./global.css', import.meta.url), 'utf8')).not.toContain('glass.css');
  });

  it('no stylesheet has a backdrop filter or asks for reduced transparency', () => {
    expect(css.filter((c) => /backdrop-filter/.test(c.text) || /prefers-reduced-transparency/.test(c.text)).map((c) => c.f)).toEqual([]);
  });

  it('no blur token and no .glass class', () => {
    expect(css.filter((c) => /--blur-/.test(c.text) || /\.glass\b/.test(c.text)).map((c) => c.f)).toEqual([]);
    const tsx = files(root, /\.tsx$/).filter((f) => /styles\.glass|className="glass|'glass/.test(readFileSync(f, 'utf8')));
    expect(tsx).toEqual([]);
  });

  it('shadows are the two of the system: shadow-sm and shadow-lg (shadow-md is gone)', () => {
    expect(css.filter((c) => /--shadow-md/.test(c.text)).map((c) => c.f)).toEqual([]);
  });
});
