import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Phase 11: the style files of the screens name Harold Lucian tokens only. The list grows with every screen task (T11.11 to T11.16);
// T11.17 makes the inventory test of tokens.test.ts cover every file and removes the aliases.
const OLD = /var\(--(ink|ink-muted|primary|primary-hover|primary-text|primary-soft|on-primary|border|border-strong|surface-100|surface-200|surface-300|surface-overlay|neutral-fill|neutral-fill-hover|success|warning|danger|on-danger|info|accent|accent-soft|on-accent|scrim|scene-\d+)\)/;

const FILES = [
  // T11.11 Flows and Versions
  './screens/flows.module.css',
  './screens/versions.module.css',
  './screens/flows.tsx',
  './screens/versions.tsx',
  // T11.12 Run
  './screens/run.module.css',
  './parameter-inputs.module.css',
  './screens/run.tsx',
  './parameter-inputs.tsx',
  // T11.13 Reference tables
  './screens/reference-tables.module.css',
  './screens/ref-import.module.css',
  './screens/reference-tables.tsx',
  './screens/ref-import-dialog.tsx',
  './screens/ref-link-dialog.tsx',
  // T11.14 Admin
  './screens/admin.module.css',
  './screens/admin.tsx',
  './screens/admin-accounts.tsx',
  './screens/admin-texts.tsx',
  './screens/admin-settings.tsx',
  './session/idle-gate.module.css',
  './session/idle-gate.tsx',
  // T11.15 Builder frame and canvas
  './builder/builder.module.css',
  './builder/builder-screen.tsx',
  './builder/canvas.tsx',
  './builder/step-card.tsx',
  './builder/step-list.tsx',
  './builder/zoom-controls.tsx',
  './builder/arrange/selection-toolbar.tsx',
];

describe('the screens use Harold Lucian tokens only', () => {
  it.each(FILES)('%s has no old token name', (f) => {
    const text = readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(text.match(OLD)?.[0]).toBeUndefined();
  });
});
