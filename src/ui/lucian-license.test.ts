import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// SPEC 18.3: every file that holds the work of a Lucian element starts with the license line of that element, and the id of the
// line is an element of the snapshot in design/harold-lucian/components/.
const src = fileURLToPath(new URL('..', import.meta.url));
const snapshot = readFileSync(new URL('../../design/harold-lucian/components/core.css', import.meta.url), 'utf8');
const IDS = new Set([...snapshot.matchAll(/Lucian UX\/UI Prompt #(\d+) · MIT/g)].map((m) => m[1]!));
const LINE = /Lucian UX\/UI Prompt #(\d+) · MIT License \(c\) 2026 Seokwoooo · https:\/\/lucianlabs\.dev\/uxui-prompt\/#(\d+)/;

function files(dir: string): string[] {
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...files(full));
    else if (/\.(css|ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(full);
  }
  return out;
}

const withLine = files(src).filter((f) => LINE.test(readFileSync(f, 'utf8')));

/** Files that port an element, by the element id (grows with every component task of Phase 11). */
const PORTS: Record<string, string[]> = {
  '438': ['components/button.tsx', 'components/button-morph.ts', 'components/button.module.css'],
  '434': ['components/field.module.css'],
  '429': ['components/search-field.tsx', 'components/search-field.module.css'],
  '433': ['components/checkbox.module.css'],
  '031': ['components/dropdown.module.css'],
  '431': ['components/date-picker.module.css'],
  '436': ['components/dialog.tsx', 'components/dialog.module.css'],
  '435': ['components/toast.tsx', 'components/toast.module.css'],
  '416': ['components/tabs.tsx', 'components/tabs.module.css'],
  '039': ['components/chips.tsx', 'components/chips.module.css', 'components/segmented.tsx', 'components/segmented.module.css'],
  '439': ['components/skeleton.tsx', 'components/skeleton.module.css'],
  '440': ['components/empty-state.tsx', 'components/empty-state.module.css'],
  '415': ['components/crumb-link.tsx', 'components/crumb-link.module.css'],
  '449': ['components/pagination.tsx', 'components/pagination.module.css'],
  '408': ['components/../account-menu.module.css'],
  '417': ['components/../nav-group.tsx', 'components/../sidebar.module.css'],
  '437': ['components/tooltip.module.css', 'components/tooltip-timing.ts', 'components/info-tip.module.css'],
};

describe('Lucian license lines', () => {
  it('the snapshot has the elements that the app ports', () => {
    for (const id of Object.keys(PORTS)) expect(IDS.has(id), `#${id}`).toBe(true);
  });

  it.each(withLine.map((f) => [f.replace(src, ''), f] as const))('%s starts with its license line, and the id is in the snapshot', (_name, file) => {
    const first = readFileSync(file, 'utf8').split('\n')[0]!;
    const m = first.match(LINE);
    expect(m, 'line 1').not.toBeNull();
    expect(m![1]).toBe(m![2]);
    expect(IDS.has(m![1]!), `#${m![1]} is an element of the snapshot`).toBe(true);
  });

  it('every file that ports an element has the line of that element', () => {
    for (const [id, list] of Object.entries(PORTS)) {
      for (const f of list) {
        const first = readFileSync(join(src, 'ui', f), 'utf8').split('\n')[0]!;
        expect(first, f).toContain(`#${id} · MIT License`);
      }
    }
  });
});
