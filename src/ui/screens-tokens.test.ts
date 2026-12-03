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
  // T11.16a Settings panel and the forms
  './builder/forms/append-form.tsx',
  './builder/forms/check-form.tsx',
  './builder/forms/clean-form.tsx',
  './builder/forms/column-mapping-form.module.css',
  './builder/forms/column-mapping-form.tsx',
  './builder/forms/column-pickers.module.css',
  './builder/forms/column-pickers.tsx',
  './builder/forms/compare-form.tsx',
  './builder/forms/dedupe-form.tsx',
  './builder/forms/filter-form.tsx',
  './builder/forms/formula-column-form.tsx',
  './builder/forms/formula-editor.module.css',
  './builder/forms/formula-editor.tsx',
  './builder/forms/group-by-form.tsx',
  './builder/forms/input-file-form.tsx',
  './builder/forms/lookup-form.tsx',
  './builder/forms/output-form.tsx',
  './builder/forms/pivot-form.tsx',
  './builder/forms/print-group.module.css',
  './builder/forms/print-group.tsx',
  './builder/forms/reference-table-form.tsx',
  './builder/forms/sheets-group.module.css',
  './builder/forms/sheets-group.tsx',
  './builder/forms/sort-form.tsx',
  './builder/forms/sort-rows.tsx',
  './builder/forms/split-form.tsx',
  './builder/forms/sql-form.tsx',
  './builder/forms/top-n-form.tsx',
  './builder/forms/unpivot-form.tsx',
  './builder/settings-panel.tsx',
  './builder/settings-panel.module.css',
  // T11.16b Parts of Phases 4 to 10 in and around the panel
  './builder/analyze/analysis-panel.module.css',
  './builder/analyze/analysis-panel.tsx',
  './builder/parameter-control/bind.tsx',
  './builder/parameter-control/parameter-control.module.css',
  './builder/parameter-control/parameter-control.tsx',
  './builder/parameters-panel.tsx',
  './builder/parameters-panel.module.css',
  './builder/step-preview.tsx',
  './builder/step-preview.module.css',
  './builder/preview-dialog.tsx',
  './builder/print-preview.tsx',
  './builder/print-preview.module.css',
  './builder/print-zoom-view.tsx',
  './builder/print-zoom-view.module.css',
  './builder/builder-dialogs.tsx',
];

describe('the screens use Harold Lucian tokens only', () => {
  it.each(FILES)('%s has no old token name', (f) => {
    const text = readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(text.match(OLD)?.[0]).toBeUndefined();
  });
});
