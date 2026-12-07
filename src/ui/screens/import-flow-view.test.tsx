import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ImportFlowView } from './import-flow-dialog';
import type { ImportFlowViewProps } from './import-flow-dialog';
import type { ImportState } from './import-flow-logic';
import { IMPORT_ERROR_LIMIT } from './import-flow-logic';

const noop = (): void => undefined;
const base: ImportFlowViewProps = {
  file: null,
  reading: false,
  readFailed: false,
  state: { kind: 'empty' },
  name: '',
  firstDay: '2026-12-07',
  nameShown: null,
  failure: null,
  busy: false,
  onChoose: noop,
  onName: noop,
  onFirstDay: noop,
  onCancel: noop,
  onImport: noop,
};
const html = (over: Partial<ImportFlowViewProps>): string => renderToStaticMarkup(<ImportFlowView {...base} {...over} />);

const valid: ImportState = {
  kind: 'valid',
  fileName: 'Monthly timesheet',
  definition: { schemaVersion: 7, nodes: [], edges: [] },
  summary: { steps: 3, byType: [{ type: 'input_file', count: 1 }, { type: 'sort', count: 2 }], parameters: 1, schemaVersion: 7 },
  warnings: [
    { step: { id: 'q', label: 'My query' }, message: 'This step runs a query in your browser.' },
    { message: 'A message of the whole flow.' },
  ],
};

describe('ImportFlowView', () => {
  it('without a file: the file field, no summary, and Import is off', () => {
    const out = html({});
    expect(out).toContain('Import a flow');
    expect(out).toContain('Choose file');
    expect(out).toContain('No file chosen');
    expect(out).not.toContain('In this file');
    expect(out).toMatch(/<button[^>]*disabled[^>]*>(?:<[^>]+>)*Import</);
    expect(out).toContain('Cancel');
  });

  it('a file with errors: lists them with their steps, says nothing was saved, and Import stays off', () => {
    const errors = Array.from({ length: 27 }, (_, i) => ({ step: { id: `s${i}`, label: `Step ${i}` }, message: `Problem ${i}.` }));
    const out = html({ file: { name: 'bad.json', size: 1200 }, state: { kind: 'errors', errors } });
    expect(out).toContain('This file cannot be imported.');
    expect(out).toContain('Nothing was saved');
    expect(out).toContain('Step 0: Problem 0.');
    expect(out).toContain(`Step ${IMPORT_ERROR_LIMIT - 1}: `);
    expect(out).not.toContain(`Step ${IMPORT_ERROR_LIMIT}: `);
    expect(out).toContain('and 7 more');
    expect(out).toContain('role="alert"');
    expect(out).not.toContain('In this file');
    expect(out).toContain('bad.json, 1 KB');
  });

  it('a valid flow: the summary, the warnings with a word and an icon, and the two fields', () => {
    const out = html({ file: { name: 'a.flow.json', size: 3000 }, state: valid, name: 'a' });
    expect(out).toContain('In this file');
    expect(out).toContain('Monthly timesheet');
    expect(out).toContain('Input file × 1, Sort × 2');
    expect(out).toContain('Warning, My query: This step runs a query in your browser.');
    expect(out).toContain('Warning, the flow: A message of the whole flow.');
    expect(out).toContain('Flow name');
    expect(out).toContain('Change file');
    expect(out).not.toMatch(/<button[^>]*disabled[^>]*>(?:<[^>]+>)*Import</);
  });

  it('Import is off for an empty name and for a name that is too long, with what to do', () => {
    const empty = html({ state: valid, name: '', nameShown: 'A flow needs a name.' });
    expect(empty).toMatch(/<button[^>]*disabled[^>]*>(?:<[^>]+>)*Import</);
    expect(empty).toContain('A flow needs a name.');
    const long = html({ state: valid, name: 'a'.repeat(101), nameShown: 'The name is too long.' });
    expect(long).toMatch(/<button[^>]*disabled[^>]*>(?:<[^>]+>)*Import</);
    expect(long).toContain('Use at most 100 characters.');
  });

  it('shows a failure of the import and the reading state', () => {
    expect(html({ state: valid, name: 'a', failure: { what: 'Nothing was saved.', next: 'Try again.' } })).toContain('Nothing was saved.');
    expect(html({ reading: true })).toContain('Reading the file');
    expect(html({ readFailed: true })).toContain('The file could not be read.');
  });

  it('a flow without a name in the file says so', () => {
    expect(html({ state: { ...valid, fileName: '' } as ImportState, name: 'x' })).toContain('No name');
  });
});
