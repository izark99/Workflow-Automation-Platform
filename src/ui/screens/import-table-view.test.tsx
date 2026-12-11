import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { exportRefTable } from '../../engine/reftable-io';
import type { ReadError } from '../../engine/reftable-io';
import { translate } from '../i18n';
import { ImportTableView, errorLine, warningLine } from './import-table-dialog';
import type { ImportTableViewProps } from './import-table-dialog';
import { importStateOf } from './import-table-logic';
import type { TableImportState } from './import-table-logic';

const noop = (): void => undefined;
const base: ImportTableViewProps = { file: null, reading: false, readFailed: false, state: { kind: 'empty' }, name: '', taken: ['OT limits'], touched: false, failure: null, busy: false, onChoose: noop, onName: noop, onCancel: noop, onImport: noop };
const html = (over: Partial<ImportTableViewProps>): string => renderToStaticMarkup(<ImportTableView {...base} {...over} />);

const table = {
  name: 'Limits',
  description: 'Per grade',
  versions: [
    { versionNo: 1, validFrom: '2026-01-01', validTo: '2026-06-30', status: 'published' as const, columns: [{ name: 'Grade', type: 'text' as const }], rows: [['A'], ['B']] },
    { versionNo: 2, validFrom: '2026-03-01', validTo: null, status: 'draft' as const, columns: [{ name: 'Grade', type: 'text' as const }], rows: [['A']] },
  ],
};
const valid = ((): TableImportState => {
  const out = exportRefTable(table);
  if (!out.ok) throw new Error('too large');
  return importStateOf(out.text);
})();

describe('ImportTableView', () => {
  it('without a file: the file field, no summary, and Import is off', () => {
    const out = html({});
    expect(out).toContain('Import table file');
    expect(out).toContain('Choose file');
    expect(out).toContain('No file chosen');
    expect(out).not.toContain('In this file');
    expect(out).toMatch(/<button[^>]*disabled[^>]*>(?:<[^>]+>)*Import</);
  });

  it('a valid file: the summary with the dates, the warnings, the name field and a note that nothing is published', () => {
    const out = html({ file: { name: 'Limits.reftable.json', size: 900 }, state: valid, name: 'Limits' });
    expect(out).toContain('In this file');
    expect(out).toContain('Version 1: 1 Jan 2026 to 30 Jun 2026, 2 rows, 1 column');
    expect(out).toContain('Version 2: 1 Mar 2026 to no end, 1 row, 1 column');
    expect(out).toContain('Version 1 was published in the file. It arrives as a draft.');
    expect(out).toContain('have days in common');
    expect(out).toContain('Table name');
    expect(out).toContain('nothing is published');
    expect(out).not.toMatch(/<button[^>]*disabled[^>]*>(?:<[^>]+>)*Import</);
  });

  it('a taken name is an error that says what to do, and Import is off', () => {
    const out = html({ state: valid, name: 'ot LIMITS' });
    expect(out).toContain('A table with this name exists already.');
    expect(out).toContain('Type another name.');
    expect(out).toMatch(/<button[^>]*disabled[^>]*>(?:<[^>]+>)*Import</);
  });

  it('an empty name shows its error only after the person typed', () => {
    expect(html({ state: valid, name: '' })).not.toContain('The table needs a name.');
    expect(html({ state: valid, name: '', touched: true })).toContain('The table needs a name.');
  });

  it('a file with errors lists 20 with their places and says "and N more", and says nothing was saved', () => {
    const errors: ReadError[] = Array.from({ length: 20 }, (_, i) => ({ code: 'cellInvalid', position: { version: 1, row: i + 1, column: 'Cap' }, params: { type: 'number', value: `x${i}` } }));
    const out = html({ state: { kind: 'errors', errors, errorCount: 57 } });
    expect(out).toContain('This file cannot be imported.');
    expect(out).toContain('Nothing was saved.');
    expect(out).toContain('Version 1, row 1, column &quot;Cap&quot;: &quot;x0&quot; does not fit the column type number.');
    expect(out).toContain('and 37 more');
    expect(out.match(/does not fit the column type/g)).toHaveLength(20);
  });

  it('shows a failure of the import itself', () => {
    expect(html({ state: valid, name: 'New', failure: { what: 'The table was not made.', next: 'Try again.' } })).toContain('The table was not made.');
  });
});

describe('the lines of errors and warnings', () => {
  const t = (key: Parameters<typeof translate>[0], params?: Parameters<typeof translate>[1]) => translate(key, params, 'en');
  it('puts the place before the text, and the line of a JSON failure', () => {
    expect(errorLine({ code: 'notJson', position: { line: 3, offset: 20 }, params: {} }, t)).toBe('line 3: The file is not valid JSON. Choose a .reftable.json file that this app exported.');
    expect(errorLine({ code: 'refusedKey', position: { path: '' }, params: { key: '__proto__' } }, t)).toBe('at the file: The key "__proto__" is not allowed. Remove it from the file.');
    expect(errorLine({ code: 'nameMissing', position: {}, params: {} }, t)).toBe('The table has no name. Add the name to the file.');
  });
  it('writes a warning', () => {
    expect(warningLine({ code: 'linkNotImported', params: {} }, t)).toBe('The file mentions a link. A link is never imported.');
  });
});
