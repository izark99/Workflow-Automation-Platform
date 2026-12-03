import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ColumnListForm } from './column-list-form';
import { translate } from '../../i18n/catalog';
import { en } from '../../i18n/messages/en';
import { vi } from '../../i18n/messages/vi';
import type { FormProps } from './types';

const props = (readOnly: boolean): FormProps => ({
  context: { testFiles: {}, refTables: [], testDate: '2026-09-30' },
  step: { id: 'column_list_1', type: 'column_list', settings: {} },
  definition: { schemaVersion: 7, nodes: [], edges: [] },
  onSettings: () => undefined,
  readOnly,
});

describe('List columns form', () => {
  it('has no setting: one line that says what the output has, and no field', () => {
    const html = renderToStaticMarkup(<ColumnListForm {...props(false)} />);
    expect(html).toContain(translate('builder.columnList.output'));
    expect(html).not.toMatch(/<input|<select|<textarea|role="checkbox"|role="switch"/);
  });
  it('keeps the help behind an info button, not in a paragraph', () => {
    const html = renderToStaticMarkup(<ColumnListForm {...props(false)} />);
    expect(html).toContain('data-infotip');
    expect(html).not.toContain(translate('builder.columnList.help'));
  });
  it('looks the same on a published version (read only): there is nothing to disable', () => {
    expect(renderToStaticMarkup(<ColumnListForm {...props(true)} />)).toBe(renderToStaticMarkup(<ColumnListForm {...props(false)} />));
  });
});

describe('List columns catalog keys', () => {
  const keys = ['builder.step.column_list.label', 'builder.step.column_list.hint', 'builder.columnList.output', 'builder.columnList.help', 'builder.columnList.helpTitle'];
  it.each(keys)('%s is in English and Vietnamese', (k) => {
    expect((en as Record<string, string>)[k], `en ${k}`).toBeTruthy();
    expect((vi as Record<string, string>)[k], `vi ${k}`).toBeTruthy();
  });
});
