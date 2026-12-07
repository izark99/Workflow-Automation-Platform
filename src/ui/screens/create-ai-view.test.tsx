import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CopyField } from '../components';
import type { RefTableView } from '../../store/types';
import { CreateAiView, StepIndicator } from './create-ai-dialog';
import type { CreateAiViewProps } from './create-ai-dialog';
import type { ContextFile } from './create-ai-context';
import { summarizeFlow } from './import-flow-logic';
import type { ImportState } from './import-flow-logic';
import type { FlowDefinition } from '../../engine/flow/types';

const noop = (): void => undefined;
const base: CreateAiViewProps = {
  step: 1,
  request: '',
  files: [],
  headerDrafts: {},
  reading: false,
  readFailed: false,
  tables: [],
  ticked: new Set(),
  onRequest: noop,
  onAddFile: noop,
  onRemoveFile: noop,
  onLabel: noop,
  onSheet: noop,
  onHeaderRow: noop,
  onToggleColumn: noop,
  onToggleTable: noop,
  onNext: noop,
  onBack: noop,
  onClose: noop,
  answer: '',
  answerState: null,
  answerFileFailed: false,
  name: '',
  nameShown: null,
  firstDay: '2026-12-07',
  failure: null,
  busy: false,
  errorsCopied: false,
  errorsCopyFailed: false,
  onAnswer: noop,
  onAnswerFile: noop,
  onCheck: noop,
  onCopyErrors: noop,
  onName: noop,
  onFirstDay: noop,
  onCreate: noop,
};
const html = (over: Partial<CreateAiViewProps>): string => renderToStaticMarkup(<CreateAiView {...base} {...over} />);
const file: ContextFile = { id: 'f1', fileName: 'Timesheet.xlsx', label: 'Timesheet', sheets: ['Data', 'Cover'], sheet: 'Data', headerRow: 2, columns: ['Mã NV', 'Hours', 'Hours'], leftOut: ['Hours'] };
const table = (id: string, name: string, readable: boolean): RefTableView => ({
  id,
  name,
  description: `About ${name}`,
  versions: readable ? [{ versionNo: 1, validFrom: '2026-01-01', validTo: null, status: 'published', columns: [{ name: 'a', type: 'text' }, { name: 'b', type: 'text' }], rows: [] }] : [],
  usedBy: [],
});
const goodRequest = 'Keep the rows where Hours is more than 8.';

describe('the step indicator', () => {
  it('has three steps, marks the current one and gives each an accessible name', () => {
    const out = renderToStaticMarkup(<StepIndicator current={2} />);
    expect(out).toContain('Describe');
    expect(out).toContain('Give it to the AI');
    expect(out).toContain('Bring the answer back');
    expect(out.match(/aria-current="step"/g)).toHaveLength(1);
    expect(out).toContain('aria-label="Step 2 of 3: Give it to the AI"');
    expect(out).toContain('data-state="done"');
  });
});

describe('CreateAiView, step 1', () => {
  it('with nothing typed: the field, the optional context, and "Make the brief" is off', () => {
    const out = html({});
    expect(out).toContain('What should the flow do?');
    expect(out).toContain('Write at least 20 characters');
    expect(out).toMatch(/<button[^>]*disabled[^>]*>[^<]*(<[^>]*>)*[^<]*Make the brief/);
    expect(out).toContain('Files the flow reads');
    expect(out).toContain('Reference tables');
    expect(out).toContain('There are no reference tables yet.');
    expect(out).toContain('Add a file');
    expect(out).toContain('About What goes into the brief');
  });

  it('with a good description: shows the count and turns "Make the brief" on', () => {
    const out = html({ request: goodRequest });
    expect(out).toContain(`${goodRequest.length} of 4,000 characters`.replace('4,000', '4000'));
    expect(out).not.toMatch(/<button[^>]*disabled[^>]*>[^<]*(<[^>]*>)*[^<]*Make the brief/);
  });

  it('a description that is too long is an error that says what to do', () => {
    const out = html({ request: 'a'.repeat(4001) });
    expect(out).toContain('The description is too long. Use at most 4000 characters.');
    expect(out).toMatch(/<button[^>]*disabled[^>]*>[^<]*(<[^>]*>)*[^<]*Make the brief/);
  });

  it('a file shows its label, its sheets, the header row, and the columns, a left-out one not pressed and a repeated one warned', () => {
    const out = html({ request: goodRequest, files: [file] });
    expect(out).toContain('Timesheet.xlsx');
    expect(out).toContain('Name of the file in the flow');
    expect(out).toContain('Header row');
    expect(out).toContain('value="2"');
    expect(out).toContain('Mã NV');
    expect(out).toContain('Columns the AI may know (1)');
    expect(out).toContain('aria-pressed="true"');
    expect(out).toContain('aria-pressed="false"');
    expect(out).toContain('Two columns are named &quot;Hours&quot;');
    expect(out).toContain('Remove Timesheet.xlsx');
  });

  it('a half typed header row keeps what was typed and says what is wrong', () => {
    const out = html({ files: [file], headerDrafts: { f1: '0' } });
    expect(out).toContain('value="0"');
    expect(out).toContain('The header row must be a whole number from 1.');
  });

  it('a file with no column says so, and a failed read says what to do', () => {
    expect(html({ files: [{ ...file, columns: [], leftOut: [] }] })).toContain('No column was found.');
    expect(html({ readFailed: true })).toContain('The file could not be read.');
    expect(html({ reading: true })).toContain('Reading the file');
  });

  it('five files turn "Add a file" off', () => {
    const five = Array.from({ length: 5 }, (_, i) => ({ ...file, id: `f${i}`, fileName: `F${i}.csv` }));
    expect(html({ files: five })).toMatch(/<button[^>]*disabled[^>]*>[^<]*(<[^>]*>)*[^<]*Add a file/);
  });

  it('lists the tables with a checkbox; a table the person may not read says its columns are not shared', () => {
    const out = html({ tables: [table('1', 'OT limits', true), table('2', 'Salaries', false)], ticked: new Set(['1']) });
    expect(out).toContain('OT limits');
    expect(out).toContain('About OT limits.');
    expect(out).toContain('2 columns');
    expect(out).toContain('The columns are not shared');
    expect(out.match(/role="checkbox"/g)).toHaveLength(2);
    expect(out.match(/aria-checked="true"/g)).toHaveLength(1);
  });
});

describe('CreateAiView, step 2', () => {
  const step2 = (over: Partial<CreateAiViewProps> = {}): string => html({ step: 2, request: goodRequest, ...over });

  it('shows the brief in a read-only field with its length, Copy, Download as file, and what is in it', () => {
    const out = step2({ files: [{ ...file, leftOut: [] }], tables: [table('1', 'OT limits', true)], ticked: new Set(['1']) });
    expect(out).toContain('The brief for the AI');
    expect(out).toContain('readOnly');
    expect(out).toMatch(/\d{2},\d{3} characters/);
    expect(out).toContain('>Copy<');
    expect(out).toContain('Download as file');
    expect(out).toContain('What is in it');
    expect(out).toContain('Your description');
    expect(out).toContain('Files: 1, with 3 column names');
    expect(out).toContain('Reference tables: 1');
    expect(out).toContain('All 20 steps and');
    expect(out).toContain('Three examples of a finished flow');
    expect(out).toContain('No data rows');
    expect(out).toContain('Back');
  });

  it('holds the names of the columns and the tables and the request, and no cell value', () => {
    const out = step2({ files: [{ ...file, leftOut: [] }], tables: [table('1', 'OT limits', true)], ticked: new Set(['1']) });
    expect(out).toContain('[&quot;Mã NV&quot;,&quot;Hours&quot;,&quot;Hours&quot;]');
    expect(out).toContain('Table &quot;OT limits&quot;');
    expect(out).toContain(goodRequest);
  });

  it('warns above 100,000 characters that some chat apps cut a long message, and points to the file', () => {
    const out = step2({ request: 'a'.repeat(100_000) });
    expect(out).toContain('Some chat apps cut a long message');
    expect(out).toContain('Download the file and attach it to the chat instead.');
  });

  it('has no warning for a brief of the usual length', () => {
    expect(step2()).not.toContain('Some chat apps cut a long message');
  });
});

describe('CopyField', () => {
  it('shows the label, the text, its length and the two buttons', () => {
    const out = renderToStaticMarkup(<CopyField label="The brief" value={'a'.repeat(12345)} downloadName="x.md" />);
    expect(out).toContain('The brief');
    expect(out).toContain('12,345 characters');
    expect(out).toContain('>Copy<');
    expect(out).toContain('Download as file');
    expect(out).not.toContain('Copied');
    expect(out).toContain('readOnly');
  });

  describe('step 3', () => {
    const definition = { schemaVersion: 1, nodes: [], edges: [] } as FlowDefinition;
    const valid: ImportState = { kind: 'valid', definition, fileName: 'Hours check', summary: summarizeFlow(definition), warnings: [{ message: 'A warning text.' }] };
    it('keeps the check button off while the answer is empty and on once there is text', () => {
      expect(html({ step: 3 })).toMatch(/<button[^>]*disabled[^>]*>[^<]*(<[^>]*>)*Check the answer/);
      expect(html({ step: 3, answer: '{}' })).not.toMatch(/<button[^>]*disabled[^>]*>[^<]*(<[^>]*>)*Check the answer/);
    });
    it('lists the errors with a button that copies them for the AI', () => {
      const out = html({ step: 3, answer: 'x', answerState: { kind: 'errors', errors: [{ message: 'The step has no type.', step: { id: 'a', label: 'Filter' } }] } });
      expect(out).toContain('The step has no type.');
      expect(out).toContain('Copy the errors for the AI');
    });
    it('shows the summary, the warnings, the name and the date only for a valid answer, and enables Create', () => {
      const out = html({ step: 3, answer: 'x', answerState: valid, name: 'Hours check' });
      expect(out).toContain('A warning text.');
      expect(out).toContain('Hours check');
      expect(out).not.toMatch(/<button[^>]*disabled[^>]*>(<[^>]*>)*[^<]*Create draft flow/);
    });
    it('keeps Create off without a valid answer or with an empty name', () => {
      expect(html({ step: 3, answer: 'x' })).toMatch(/disabled[^>]*>(<[^>]*>)*[^<]*Create draft flow/);
      expect(html({ step: 3, answer: 'x', answerState: valid, name: '' })).toMatch(/disabled[^>]*>(<[^>]*>)*[^<]*Create draft flow/);
    });
    it('shows a failure to create and a failure to read the file', () => {
      expect(html({ step: 3, failure: { what: 'Could not save.', next: 'Try again.' } })).toContain('Could not save.');
      expect(html({ step: 3, answerFileFailed: true })).toContain('could not be read');
    });
  });
});
