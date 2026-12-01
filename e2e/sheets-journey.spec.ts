// T10.12: the journeys of an Output step with several sheets, from the browser. The monthly timesheet flow of flows/ is read by the test and its three
// Output steps become one Output step with three sheets (a copy: the file is not edited); the files come from testcase/, never from src/.
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import * as XLSX from 'xlsx';
import { compareWorkbooks, formatComparison, readWorkbook } from '../scripts/lib/compare-workbooks';
import { sentinelForms } from '../scripts/lib/request-audit';
import { watchRequests } from '../acceptance/helpers';
import { DATASETS, pickDate, seedTimesheet } from './journey-data';

const TODAY = '2026-11-17';
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(`${TODAY}T09:00:00+07:00`));
});

const panel = (page: Page) => page.getByRole('complementary', { name: 'Step settings' });
const ds = DATASETS[0]!;
const cellText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));

type Settings = Record<string, unknown>;
interface Def { schemaVersion: number; nodes: { id: string; type: string; label?: string; settings: Settings }[]; edges: Record<string, unknown>[] }

/** The three Output steps of the timesheet flow as one Output step with three cards: Summary (with a print layout), Exceptions, OT_breaches. */
function oneStepThreeSheets(definition: Record<string, unknown>): Record<string, unknown> {
  const d = definition as unknown as Def;
  const old = (id: string) => d.nodes.find((n) => n.id === id)!.settings;
  const sheet = (id: string, source: string, extra: Settings = {}): Settings => {
    const settings = { ...old(id) };
    const name = settings.sheet;
    for (const key of ['file', 'format', 'sheet']) delete settings[key];
    return { source, name, ...settings, ...extra };
  };
  const print = {
    enabled: true, orientation: 'landscape',
    header: [{ text: 'BÁO CÁO CHẤM CÔNG THÁNG {month_year}', align: 'center', bold: true, size: 'large' }, { text: 'Luồng: {flow} - {rows} nhân viên', align: 'left', bold: false, size: 'normal' }],
    dateLine: 'Hà Nội, ngày {day} tháng {month} năm {year}',
    signers: [{ title: 'Người lập biểu', line: '(Ký, ghi rõ họ tên)', name: '' }, { title: 'Giám đốc', line: '(Ký, ghi rõ họ tên)', name: 'Nguyễn Văn A' }],
  };
  const sources = ['sum-exception-zero', 'exceptions-all', 'breaches-all'];
  const outs = ['out-summary', 'out-exceptions', 'out-breaches'];
  return {
    ...d,
    schemaVersion: 6,
    nodes: [
      ...d.nodes.filter((n) => !outs.includes(n.id) || n.id === 'out-summary').map((n) =>
        n.id === 'out-summary' ? { ...n, label: 'Report', settings: { file: 'Result', format: 'xlsx', sheets: [sheet('out-summary', `${sources[0]}:out`, { print }), sheet('out-exceptions', `${sources[1]}:out`), sheet('out-breaches', `${sources[2]}:out`)] } } : n,
      ),
    ],
    edges: [...d.edges.filter((e) => !outs.includes(String(e.target))), ...sources.map((source, i) => ({ source, sourceHandle: 'out', target: 'out-summary', targetHandle: `in${i + 1}` }))],
  };
}

const read = (wb: XLSX.WorkBook, name: string, from = 0) => XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name]!, { header: 1, raw: true, defval: null, blankrows: true }).slice(from);

test('journey 10: one Output step with three sheets is previewed sheet by sheet, published, run on the September files, downloaded and read back', async ({ page }) => {
  test.setTimeout(420_000);
  const requests = watchRequests(page);
  await seedTimesheet(page, ds, { draft: true, transform: oneStepThreeSheets });
  await page.goto('/flows/flow-ts/versions/1');

  // The Output card says how many sheets it writes, and the Configure tab has one card for each sheet in the order of the file.
  const card = page.locator('.react-flow__node[data-id="out-summary"]');
  await expect(card).toContainText('3 sheets');
  await card.click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  for (const [i, name] of ['Summary', 'Exceptions', 'OT_breaches'].entries()) {
    await expect(panel(page).getByRole('group', { name: `Sheet ${i + 1}`, exact: true }).getByRole('textbox', { name: 'Sheet name' })).toHaveValue(name);
  }
  await expect(panel(page).getByRole('group', { name: 'Sheet 1', exact: true }).getByRole('switch', { name: 'Print layout' })).toBeChecked();

  // The Test tab: one tab for each sheet; each is previewed with its own columns.
  await panel(page).getByRole('tab', { name: 'Test' }).click();
  for (const [i, file] of Object.values(ds.inputs).entries()) await panel(page).locator('input[type=file]').nth(i).setInputFiles(path.join(ds.dir, file));
  const tabs = panel(page).getByRole('tablist', { name: 'Sheets of the file' });
  await expect(tabs.getByRole('tab')).toHaveText(['Summary', 'Exceptions', 'OT_breaches']);
  await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
  const header = (text: string) => panel(page).getByRole('table', { name: 'Preview rows' }).getByRole('columnheader', { name: text, exact: true });
  await expect(header('employee_id')).toBeVisible({ timeout: 180_000 });
  await expect(header('ot_total_hours')).toBeVisible();
  const preview = panel(page).getByRole('region', { name: 'Print preview' });
  await expect(preview.getByRole('img').first()).toBeVisible({ timeout: 180_000 });
  await tabs.getByRole('tab', { name: 'Exceptions' }).click();
  await expect(header('reason')).toBeVisible({ timeout: 180_000 });
  await expect(preview).toHaveCount(0);
  await tabs.getByRole('tab', { name: 'OT_breaches' }).click();
  await expect(header('limit_hours')).toBeVisible({ timeout: 180_000 });

  // Publish and run on the September files.
  await page.getByRole('banner').getByRole('button', { name: 'Publish' }).click();
  await page.getByRole('dialog', { name: 'Publish v1?' }).getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'v1 published.' })).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: 'Run' }).click();
  await pickDate(page, /^Effective date:/, TODAY, ds.effectiveDate);
  for (const [key, file] of Object.entries(ds.inputs)) await page.locator(`input[aria-label="Choose file: ${key}"]`).setInputFiles(path.join(ds.dir, file));
  await page.getByRole('button', { name: 'Run flow', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Result: run finished' })).toBeVisible({ timeout: 240_000 });
  // One file, with the number of sheets and the layout badge, and one tab for each sheet.
  const downloads = page.getByRole('button', { name: /^Download .*\.xlsx$/ });
  await expect(downloads).toHaveCount(1);
  const listing = downloads.locator('xpath=..');
  await expect(listing).toContainText('3 sheets');
  await expect(listing).toContainText('Print layout');
  await expect(page.getByRole('tablist', { name: 'Output sheets' }).getByRole('tab')).toHaveCount(3);

  // Download and read the workbook back: the order and the names of the sheets, the tables, the layout of the sheet that has one.
  const [download] = await Promise.all([page.waitForEvent('download'), downloads.click()]);
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'dfw-')), download.suggestedFilename());
  await download.saveAs(file);
  const actual = readWorkbook(new Uint8Array(readFileSync(file)));
  const expected = readWorkbook(new Uint8Array(readFileSync(path.join(ds.dir, ds.expectedFile))));
  expect(actual.SheetNames).toEqual(['Summary', 'Exceptions', 'OT_breaches']);
  const comparison = compareWorkbooks(expected, actual, ['Exceptions', 'OT_breaches']);
  expect(comparison.ok, formatComparison(comparison)).toBe(true);
  const summary = read(actual, 'Summary');
  expect(cellText(summary[0]![0])).toBe('BÁO CÁO CHẤM CÔNG THÁNG 09/2026');
  const want = read(expected, 'Summary');
  const got = summary.slice(3, 3 + want.length);
  expect(got).toHaveLength(want.length);
  for (let r = 0; r < want.length; r++) for (let c = 0; c < want[r]!.length; c++) expect(cellText(got[r]?.[c]), `Summary row ${r + 1} column ${c + 1}`).toBe(cellText(want[r]![c]));
  expect(summary.slice(3 + want.length).flat().map(cellText)).toContain('Giám đốc');

  // Privacy: no request carried a piece of the files.
  const origin = new URL(page.url()).origin;
  expect(requests.filter((r) => r.url.startsWith('http') && !r.url.startsWith(origin))).toEqual([]);
  expect(requests.filter((r) => r.postData)).toEqual([]);
  const marker = cellText(want[1]![1]);
  expect(marker.length).toBeGreaterThan(3);
  for (const form of sentinelForms(marker)) expect(requests.filter((r) => [r.url, ...Object.values(r.headers)].join('\n').includes(form))).toEqual([]);
});

test('journey 11: a step removed on the canvas takes its connection and its sheet with it, and the card of the Output step goes', async ({ page }) => {
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create flow' }).click();
  await page.getByRole('textbox', { name: 'Flow name' }).fill('Canvas sheets');
  await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
  const add = (name: string) => page.getByRole('button', { name: `Add step ${name}` }).click();
  await add('Input file');
  await add('Filter');
  await add('Output');
  // Two sheets: the first from the Filter step, the second from the Input step.
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await panel(page).getByRole('button', { name: /^Add sheet/ }).click();
  await page.getByRole('option', { name: /Input file/ }).first().click();
  const output = page.locator('.react-flow__node').last();
  await expect(output).toContainText('2 sheets');
  await expect(page.locator('.react-flow__edge')).toHaveCount(3);
  // Remove the Filter step on the canvas: select it and press Delete. Its two connections go, and the sheet that took its table from it goes too.
  await page.locator('.react-flow__node').nth(1).click();
  await page.keyboard.press('Delete');
  await expect(page.locator('.react-flow__node')).toHaveCount(2);
  await expect(page.locator('.react-flow__edge')).toHaveCount(1);
  await expect(output).not.toContainText('sheets');
  await output.click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await expect(panel(page).getByRole('group', { name: 'Sheet 2', exact: true })).toHaveCount(0);
  await expect(panel(page).getByRole('group', { name: 'Sheet 1', exact: true })).toBeVisible();
  // The card that is left reads the Input step, and the connection is on the first input.
  await expect(panel(page).getByRole('group', { name: 'Sheet 1', exact: true }).getByRole('button', { name: /^Source/ })).toContainText('Input file');
});

test('journey 12: a flow with the old Output settings is opened without a change, run on the September files and equals the expected workbook', async ({ page }) => {
  test.setTimeout(300_000);
  await seedTimesheet(page, ds);
  await page.goto('/flows/flow-ts/versions/1');
  await page.locator('.react-flow__node[data-id="out-summary"]').click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  // The old step shows its sheet as before, with only "Add sheet" in the group; opening it changed nothing.
  await expect(panel(page).getByRole('textbox', { name: 'Sheet name' })).toHaveValue('Summary');
  await expect(panel(page).getByRole('group', { name: 'Sheets', exact: true }).getByRole('button', { name: /^Add sheet/ })).toBeVisible();
  await expect(page.getByText('Unsaved changes')).toHaveCount(0);
  await page.getByRole('banner').getByRole('link', { name: 'Run' }).click();
  await pickDate(page, /^Effective date:/, TODAY, ds.effectiveDate);
  for (const [key, file] of Object.entries(ds.inputs)) await page.locator(`input[aria-label="Choose file: ${key}"]`).setInputFiles(path.join(ds.dir, file));
  await page.getByRole('button', { name: 'Run flow', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Result: run finished' })).toBeVisible({ timeout: 240_000 });
  const downloads = page.getByRole('button', { name: /^Download .*\.xlsx$/ });
  // The file is listed once, and it says how many sheets it has (three Output steps with one file name write three sheets, as one step with three sheets does).
  await expect(downloads).toHaveCount(1);
  await expect(downloads.locator('xpath=..')).toContainText('3 sheets');
  const [download] = await Promise.all([page.waitForEvent('download'), downloads.click()]);
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'dfw-')), download.suggestedFilename());
  await download.saveAs(file);
  const actual = readWorkbook(new Uint8Array(readFileSync(file)));
  const expected = readWorkbook(new Uint8Array(readFileSync(path.join(ds.dir, ds.expectedFile))));
  const comparison = compareWorkbooks(expected, actual, ['Summary', 'Exceptions', 'OT_breaches']);
  expect(comparison.ok, formatComparison(comparison)).toBe(true);
});
