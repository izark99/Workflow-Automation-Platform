import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { exportRefTable } from '../src/engine/reftable-io';
import { seedSnapshot } from '../src/store/seed';

// Phase 14, SPEC 21.4: the dialog "Import table file" on the Reference tables screen (the journeys across two browser contexts are in ref-table-journeys.spec.ts).
const URL = '/reference-tables';
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Import table file' });
const importButton = (page: Page) => dialog(page).getByRole('button', { name: 'Import', exact: true });
const toast = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text });
const choose = (page: Page, name: string, text: string) => dialog(page).locator('input[type=file]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });

const source = {
  name: 'Grade caps',
  description: 'Caps per grade',
  versions: [
    { versionNo: 1, validFrom: '2026-01-01', validTo: '2026-06-30', status: 'published' as const, columns: [{ name: 'Grade', type: 'text' as const }, { name: 'Cap', type: 'number' as const }], rows: [['A', 30], ['B', null]] },
    { versionNo: 2, validFrom: '2026-07-01', validTo: null, status: 'published' as const, columns: [{ name: 'Grade', type: 'text' as const }, { name: 'Cap', type: 'number' as const }], rows: [['A', 40], ['B', 35], ['C', 20]] },
  ],
};
const FILE = (() => {
  const out = exportRefTable(source);
  if (!out.ok) throw new Error('too large');
  return out.text;
})();

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-11T09:00:00+07:00'));
});

async function open(page: Page) {
  await page.goto(URL);
  await page.getByRole('button', { name: 'Import table file' }).click();
  await expect(dialog(page)).toBeVisible();
}

test('a user has no Import table file button', async ({ page }) => {
  const s = { ...seedSnapshot(), currentUserId: 'user-lan' };
  await page.addInitScript((j) => localStorage.setItem('dfw.seed', j), JSON.stringify(s));
  await page.goto(URL);
  await expect(page.getByRole('heading', { name: 'Reference tables', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import table file' })).toHaveCount(0);
});

test('without a file the dialog asks for one and Import is off', async ({ page }) => {
  await open(page);
  await expect(dialog(page)).toContainText('No file chosen');
  await expect(importButton(page)).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog(page)).toHaveCount(0);
});

test('a table file makes a new table with every version as a draft, with its dates and rows, and the screen shows it', async ({ page }) => {
  await open(page);
  await choose(page, 'Grade caps.reftable.json', FILE);
  await expect(dialog(page)).toContainText('Version 1: 1 Jan 2026 to 30 Jun 2026, 2 rows, 2 columns');
  await expect(dialog(page)).toContainText('Version 2: 1 Jul 2026 to no end, 3 rows, 2 columns');
  await expect(dialog(page)).toContainText('Version 1 was published in the file. It arrives as a draft.');
  await expect(dialog(page).getByLabel('Table name')).toHaveValue('Grade caps');
  await importButton(page).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(toast(page, 'Imported "Grade caps" with 2 versions as drafts')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Grade caps', level: 2 })).toBeVisible();
  // Both versions are drafts, with the dates of the file, and nothing is published.
  await expect(page.getByRole('group', { name: 'Versions' }).getByRole('button')).toHaveCount(2);
  await expect(page.getByText('Draft', { exact: true }).first()).toBeVisible();
  await page.getByRole('group', { name: 'Versions' }).getByRole('button').first().click();
  await expect(page.getByRole('table', { name: 'Rows of Grade caps' }).locator('tbody tr')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
});

test('a taken name is changed to name (2), and a name typed that is taken is an error', async ({ page }) => {
  await open(page);
  await choose(page, 'OT limits.reftable.json', FILE);
  await expect(dialog(page).getByLabel('Table name')).toHaveValue('OT limits (2)');
  await dialog(page).getByLabel('Table name').fill('attendance codes');
  await expect(dialog(page)).toContainText('A table with this name exists already.');
  await expect(importButton(page)).toBeDisabled();
  await dialog(page).getByLabel('Table name').fill('Grade caps');
  await expect(importButton(page)).toBeEnabled();
});

test('an invalid file saves nothing: the errors have their places, and the tables are as before', async ({ page }) => {
  await open(page);
  const broken = JSON.parse(FILE) as { versions: { rows: unknown[][] }[] };
  broken.versions[0]!.rows[0]![1] = 'abc';
  await choose(page, 'broken.reftable.json', JSON.stringify(broken));
  await expect(dialog(page)).toContainText('This file cannot be imported.');
  await expect(dialog(page)).toContainText('Version 1, row 1, column "Cap": "abc" does not fit the column type number.');
  await expect(dialog(page)).toContainText('Nothing was saved.');
  await expect(importButton(page)).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('list', { name: 'Reference tables' }).getByRole('link')).toHaveCount(3);
});

test('a file that is not JSON says so, with its line', async ({ page }) => {
  await open(page);
  await choose(page, 'x.reftable.json', '{\n  "format": \n oops }');
  await expect(dialog(page)).toContainText('The file is not valid JSON');
  await expect(dialog(page)).toContainText('line 3');
});
