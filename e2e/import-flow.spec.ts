import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import * as XLSX from 'xlsx';
import { seedRunnableFlow } from './runnable-flow';

// Phase 13, SPEC 20.4: Import a flow. A file made in one browser context is imported in a clean one.
const NOW = new Date('2026-11-17T09:00:00+07:00');
const DATA = 'name,kind\nAnn,WEEK\nBob,MONTH\nCy,YEAR\n';
const FLOW_FILE = join(process.cwd(), 'flows/monthly-timesheet.flow.json');

const fresh = async (browser: Browser): Promise<Page> => {
  const context = await browser.newContext({ baseURL: 'http://localhost:4178', viewport: { width: 1440, height: 900 }, timezoneId: 'Asia/Ho_Chi_Minh', acceptDownloads: true });
  const page = await context.newPage();
  await page.clock.setFixedTime(NOW);
  return page;
};
const flowFile = (name: string, text: string) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Import a flow' });
const header = (page: Page) => page.getByRole('banner');

async function openImport(page: Page, file: ReturnType<typeof flowFile>) {
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Import flow' }).click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).locator('input[type=file]').setInputFiles(file);
}

/** The text of the file that the builder exports for the open version. */
async function exportFromBuilder(page: Page): Promise<string> {
  await header(page).getByRole('button', { name: 'More' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('option', { name: 'Export version' }).click()]);
  return readFileSync((await download.path())!, 'utf8');
}

/** Runs the open flow on the csv from the Run screen and returns the rows of the sheet that it writes. */
async function runOnData(page: Page, runUrl: string): Promise<unknown[]> {
  await page.goto(runUrl);
  await page.locator('input[type=file]').setInputFiles({ name: 'people.csv', mimeType: 'text/csv', buffer: Buffer.from(DATA) });
  await expect(page.getByText('Ready', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Run flow$|^Run again$/ }).click();
  await expect(page.getByRole('heading', { name: 'Result: run finished' })).toBeVisible({ timeout: 60_000 });
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download Result.xlsx' }).click()]);
  const path = join(mkdtempSync(join(tmpdir(), 'dfw-')), 'Result.xlsx');
  await download.saveAs(path);
  const wb = XLSX.read(readFileSync(path));
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]!]!, { header: 1 });
}

test('a file exported in one browser context imports in a clean one: the same flow and the same run', async ({ page, browser }) => {
  // Context A: the flow is seeded and published; export it and run it.
  await page.clock.setFixedTime(NOW);
  await seedRunnableFlow(page);
  await page.goto('/flows/flow-run/versions');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export v1' }).click()]);
  const original = readFileSync((await download.path())!, 'utf8');
  const rowsA = await runOnData(page, '/flows/flow-run/run');
  expect(rowsA).toEqual([['name', 'kind', 'limit'], ['Ann', 'WEEK', 16], ['Bob', 'MONTH', 40], ['Cy', 'YEAR']]);

  // Context B: nothing is seeded. The flow does not exist there.
  const b = await fresh(browser);
  const seen: string[] = [];
  b.on('request', (r) => seen.push(`${r.method()} ${r.url()}${r.postData() ? ' (with a body)' : ''}`));
  await openImport(b, flowFile('Run test flow-v1.flow.json', original));
  await expect(b.getByRole('heading', { name: 'In this file' })).toBeVisible();
  await expect(dialog(b)).toContainText('Input file × 1, Lookup / Join × 1, Output × 1');
  // The field holds the name of the file; the person gives the flow the name of the original.
  await dialog(b).getByRole('textbox', { name: 'Flow name' }).fill('Run test flow');
  await dialog(b).getByRole('button', { name: 'Import', exact: true }).click();
  await expect(b).toHaveURL(/\/flows\/[^/]+\/versions\/1$/);
  await expect(header(b).getByText('Draft', { exact: true })).toBeVisible();
  await expect(b.locator('.react-flow__node')).toHaveCount(3);

  // The same flow: the file that this version exports is the file that was imported, byte for byte.
  expect(await exportFromBuilder(b)).toBe(original);

  // The same run: publish the draft (the person's decision, never the import's), then run on the same data.
  await header(b).getByRole('button', { name: 'Publish' }).click();
  await b.getByRole('dialog', { name: 'Publish v1?' }).getByRole('button', { name: 'Publish' }).click();
  await expect(header(b).getByRole('link', { name: 'Run' })).toBeVisible();
  const runUrl = new URL((await header(b).getByRole('link', { name: 'Run' }).getAttribute('href'))!, b.url()).pathname;
  expect(await runOnData(b, runUrl)).toEqual(rowsA);

  // No request carried the file: only static files of the app were loaded, with GET and no body.
  const origin = new URL(b.url()).origin;
  expect(seen.filter((s) => !s.startsWith('GET ') || !s.slice(4).startsWith(origin) || s.includes('(with a body)'))).toEqual([]);
  await b.context().close();
});

test('a file with errors saves nothing: the errors are listed with their steps and Import stays off', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  const bad = JSON.stringify({
    schemaVersion: 7,
    name: 'Bad',
    nodes: [
      { id: 'in', type: 'input_file', label: 'People', settings: { key: 'people' } },
      { id: 't', type: 'top_n', label: 'Top ones', settings: { n: 'many' } },
      { id: 's', type: 'sort', settings: { keys: 5 } },
    ],
    edges: [{ source: 'in', target: 't' }, { source: 'in', target: 's' }],
  });
  await page.goto('/flows');
  await expect(page.getByRole('table', { name: 'Flows' }).locator('tbody tr').first()).toBeVisible();
  const before = await page.getByRole('table', { name: 'Flows' }).locator('tbody tr').count();
  expect(before).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Import flow' }).click();
  await dialog(page).locator('input[type=file]').setInputFiles(flowFile('bad.flow.json', bad));
  const alert = dialog(page).getByRole('alert');
  await expect(alert).toContainText('This file cannot be imported.');
  await expect(alert).toContainText('Nothing was saved.');
  await expect(alert).toContainText('Top ones: ');
  await expect(alert).toContainText('Top N step "t"');
  await expect(dialog(page).getByRole('button', { name: 'Import', exact: true })).toBeDisabled();
  await expect(dialog(page).getByRole('textbox', { name: 'Flow name' })).toHaveCount(0);

  // Another file can be chosen in the same dialog: not a flow at all.
  await dialog(page).locator('input[type=file]').setInputFiles(flowFile('notes.json', 'this is not json'));
  await expect(dialog(page).getByRole('alert')).toContainText('No flow found');
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole('table', { name: 'Flows' }).locator('tbody tr')).toHaveCount(before);
});

test('many errors: the first 20 are listed, then "and N more"', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  const nodes = Array.from({ length: 30 }, (_, i) => ({ id: `n${i}`, type: 'top_n', settings: { n: 'x' } }));
  await openImport(page, flowFile('many.flow.json', JSON.stringify({ schemaVersion: 7, nodes, edges: [] })));
  const alert = dialog(page).getByRole('alert');
  await expect(alert).toContainText('This file cannot be imported.');
  await expect(alert.getByRole('listitem')).toHaveCount(21);
  await expect(alert.getByRole('listitem').last()).toHaveText(/^and \d+ more$/);
});

test('a file of the older schemaVersion imports and stays that version', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  const text = readFileSync(FLOW_FILE, 'utf8');
  const original = JSON.parse(text) as { schemaVersion: number; name: string };
  expect(original.schemaVersion).toBe(1);
  await openImport(page, flowFile('monthly-timesheet.flow.json', text));
  await expect(dialog(page)).toContainText('File version');
  await dialog(page).getByRole('textbox', { name: 'Flow name' }).fill(original.name);
  await dialog(page).getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page).toHaveURL(/\/flows\/[^/]+\/versions\/1$/);
  const exported = JSON.parse(await exportFromBuilder(page)) as typeof original;
  expect(exported).toEqual(original);
  expect(exported.schemaVersion).toBe(1);
});

test('a flow that names a missing reference table imports with the warning', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  const text = JSON.stringify({ schemaVersion: 1, name: 'Needs a table', nodes: [{ id: 'r', type: 'reference_table', label: 'Limits table', settings: { table: 'No such table' } }, { id: 'o', type: 'output', settings: { file: 'Result', format: 'xlsx', sheet: 'Rows' } }], edges: [{ source: 'r', target: 'o' }] });
  await openImport(page, flowFile('Needs a table.flow.json', text));
  await expect(dialog(page)).toContainText('Warning, Limits table: The reference table "No such table" does not exist in this app.');
  await dialog(page).getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page).toHaveURL(/\/flows\/[^/]+\/versions\/1$/);
  await expect(page.locator('.react-flow__node')).toHaveCount(2);
});

test('a name that is empty or longer than 100 characters keeps Import off', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await openImport(page, flowFile('ok.flow.json', JSON.stringify({ schemaVersion: 1, nodes: [], edges: [] })));
  const name = dialog(page).getByRole('textbox', { name: 'Flow name' });
  const confirm = dialog(page).getByRole('button', { name: 'Import', exact: true });
  await expect(name).toHaveValue('ok');
  await expect(confirm).toBeEnabled();
  await name.fill('');
  await expect(confirm).toBeDisabled();
  await name.fill('a'.repeat(101));
  await expect(dialog(page)).toContainText('The name is too long.');
  await expect(confirm).toBeDisabled();
  await name.fill('a'.repeat(100));
  await expect(confirm).toBeEnabled();
});
