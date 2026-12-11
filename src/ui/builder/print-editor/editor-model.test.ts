import { describe, expect, it } from 'vitest';
import { defaultPrintSettings } from '../../../engine/output/print/settings';
import { columnLetter, editorPlan, objectPlace, openCanvas, pageRows, pagesToShow, sampleTable, SAMPLE_ROW_COUNT } from './editor-model';

const tokens = { effectiveDate: '2026-09-30', runDate: '2026-12-11', flow: 'Timesheet', params: {} };

describe('the sample table', () => {
  it('has the columns of the sheet and a few rows that say sample', () => {
    const t = sampleTable(['Id', 'Name'], 'Sample');
    expect(t.columns.map((c) => c.name)).toEqual(['Id', 'Name']);
    expect(t.rows).toHaveLength(SAMPLE_ROW_COUNT);
    expect(t.rows[0]).toEqual(['Sample 1', 'Sample 1']);
  });
  it('has one column when the sheet has none yet, and the real rows when there are some', () => {
    expect(sampleTable([], 'S').columns).toHaveLength(1);
    const real = { columns: [{ name: 'X', type: 'number' as const }], rows: [[1], [2]] };
    expect(sampleTable(['Id'], 'S', real)).toBe(real);
  });
});

describe('opening a layout', () => {
  const print = { ...defaultPrintSettings(), header: [{ text: 'Title', align: 'center' as const, bold: true, size: 'large' as const }] };
  it('converts a Phase 9 layout into objects', () => {
    const o = openCanvas(undefined, print, 3);
    expect(o.converted).toBe(true);
    expect(o.canvas.objects.map((x) => x.kind)).toEqual(['text', 'table', 'pageNumbers']);
  });
  it('reads a stored canvas as it is', () => {
    const stored = { objects: [{ id: 'table', kind: 'table', col: 1, row: 1, repeatHeader: true }] };
    const o = openCanvas(stored, print, 3);
    expect(o.converted).toBe(false);
    expect(o.canvas.objects).toHaveLength(1);
  });
  it('falls back to the conversion and says why when the stored canvas is not valid', () => {
    const o = openCanvas({ objects: [] }, print, 3);
    expect(o.converted).toBe(true);
    expect(o.problems.length).toBeGreaterThan(0);
  });
});

describe('the plan of the editor', () => {
  const print = { ...defaultPrintSettings(), header: [{ text: 'Report {flow}', align: 'left' as const, bold: false, size: 'normal' as const }] };
  const table = sampleTable(['Id', 'Name'], 'Sample');
  const canvas = openCanvas(undefined, print, 2).canvas;
  it('replaces the tokens and gives one page for the sample', () => {
    const e = editorPlan({ print, canvas, table, tokens, language: 'en' });
    expect(e.pages).toHaveLength(1);
    expect(e.pages[0]!.items.some((i) => i.text === 'Report Timesheet')).toBe(true);
  });
  it('shows the first page alone, or all of them', () => {
    const many = sampleTable(['Id'], 'S', { columns: [{ name: 'Id', type: 'text' }], rows: Array.from({ length: 200 }, (_, i) => [`R${i}`]) });
    const e = editorPlan({ print, canvas: openCanvas(undefined, print, 1).canvas, table: many, tokens, language: 'en' });
    expect(e.pages.length).toBeGreaterThan(1);
    expect(pagesToShow(e.pages, false)).toHaveLength(1);
    expect(pagesToShow(e.pages, true)).toHaveLength(e.pages.length);
  });
});

describe('the rows of a page and the place of an object', () => {
  const print = { ...defaultPrintSettings(), header: [{ text: 'T', align: 'left' as const, bold: false, size: 'normal' as const }] };
  const many = sampleTable(['Id'], 'S', { columns: [{ name: 'Id', type: 'text' }], rows: Array.from({ length: 200 }, (_, i) => [`R${i}`]) });
  const canvas = openCanvas(undefined, print, 1).canvas;
  const e = editorPlan({ print, canvas, table: many, tokens, language: 'en' });
  it('the first page holds the rows from the first row; a later page starts with the print titles', () => {
    expect(pageRows(e.plan, 1)[0]).toBe(1);
    const second = pageRows(e.plan, 2);
    expect(e.plan.titles).not.toBeNull();
    expect(second[0]).toBe(e.plan.titles!.from);
    expect(second).toContain(e.plan.pages[1]!.firstRow);
    expect(pageRows(e.plan, 99)).toEqual([]);
  });
  it('gives the place of each kind of object', () => {
    const o = canvas.objects;
    expect(objectPlace(o[0]!, 1)).toEqual({ c1: 1, c2: 1, r1: 1, r2: 1 });
    expect(objectPlace(o.find((x) => x.kind === 'table')!, 4)).toEqual({ c1: 1, c2: 4, r1: 3, r2: 3 });
    expect(objectPlace(o.find((x) => x.kind === 'pageNumbers')!, 4)).toBeNull();
  });
});

it('names the columns as a sheet does', () => {
  expect([1, 26, 27, 52, 53, 702, 703].map(columnLetter)).toEqual(['A', 'Z', 'AA', 'AZ', 'BA', 'ZZ', 'AAA']);
});
