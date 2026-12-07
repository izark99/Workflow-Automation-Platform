import { describe, expect, it } from 'vitest';
import { defaultFunctions } from '../../engine/formula/tier1';
import { BRIEF_FILE_NAME, LONG_BRIEF, briefOf, contentsOf, englishFunctionDescriptions, isLongBrief } from './create-ai-logic';

const parts = { request: '  Keep the rows where Hours is more than 8.  ', files: [{ label: 'Timesheet', sheet: '', headerRow: 1, columns: ['Employee', 'Hours'] }], tables: [{ name: 'Prices', description: 'Unit prices', columns: ['Product', 'Price'] }] };

describe('the brief of the dialog', () => {
  it('has an English description for every function, from the catalog', () => {
    const d = englishFunctionDescriptions();
    expect(Object.keys(d).sort()).toEqual([...Object.keys(defaultFunctions), 'PARAM'].sort());
    for (const [name, text] of Object.entries(d)) expect(text.length, name).toBeGreaterThan(10);
  });

  it('holds the names of the columns and the tables, the request trimmed and last, and no more', () => {
    const brief = briefOf(parts);
    expect(brief).toContain('["Employee","Hours"]');
    expect(brief).toContain('Table "Prices"');
    expect(brief.endsWith('Keep the rows where Hours is more than 8.\n')).toBe(true);
  });

  it('names the download file and the length above which the dialog warns', () => {
    expect(BRIEF_FILE_NAME).toBe('flow-brief.md');
    expect(isLongBrief(LONG_BRIEF)).toBe(false);
    expect(isLongBrief(LONG_BRIEF + 1)).toBe(true);
  });

  it('lists what is in it: the description, files, tables, steps and functions, examples, and no data rows', () => {
    expect(contentsOf(parts).map((l) => l.key)).toEqual(['request', 'files', 'tables', 'steps', 'examples', 'noRows']);
    expect(contentsOf(parts)[1]!.params).toEqual({ n: 1, m: 2 });
    expect(contentsOf({ request: 'x', files: [], tables: [] }).map((l) => l.key)).toEqual(['request', 'steps', 'examples', 'noRows']);
    expect(contentsOf(parts)[3]!.params).toEqual({ steps: 20, functions: Object.keys(defaultFunctions).length + 1 });
  });
});
