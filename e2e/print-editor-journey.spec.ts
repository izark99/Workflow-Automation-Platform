import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import * as XLSX from 'xlsx';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-11T09:00:00+07:00'));
});

// T15.18: the whole journey of the editor: build on a flow with no layout, apply, save, publish, run, download the xlsx and compare its cells with the editor.
const panel = (page: Page) => page.getByRole('complementary', { name: 'Step settings' });
const settle = (d: ReturnType<Page['locator']>) => d.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined));
const csv = { name: 'data.csv', mimeType: 'text/csv', buffer: Buffer.from('name,hours\nAn,8\nBinh,7\nChi,6\n') };

test('build a layout in the editor, apply, save, publish, run, download: the cells are the ones of the editor', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create flow' }).click();
  await page.getByRole('textbox', { name: 'Flow name' }).fill('Journey flow');
  await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
  await page.getByRole('button', { name: 'Add step Input file' }).click();
  await page.getByRole('button', { name: 'Add step Output' }).click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await panel(page).getByRole('switch', { name: 'Print layout' }).click();
  await panel(page).getByRole('button', { name: 'Edit layout' }).click();
  const dialog = page.getByRole('dialog', { name: /Edit layout/ });
  await expect(dialog).toBeVisible();
  await settle(dialog);
  const tools = dialog.getByRole('group', { name: 'Layout tools' });
  const list = dialog.getByRole('complementary', { name: 'Objects on the page' });
  const props = dialog.getByRole('region', { name: 'Properties' });

  await tools.getByRole('button', { name: 'Text', exact: true }).click();
  await props.getByRole('textbox', { name: 'Text' }).fill('Hours of {flow}');
  await props.getByRole('button', { name: /^Page mode/ }).click();
  await page.getByRole('option', { name: 'First page' }).click();
  await tools.getByRole('button', { name: 'Signatures' }).click();
  await props.getByRole('button', { name: 'Add signer' }).click();
  await props.getByRole('textbox', { name: 'Title of signer 1', exact: true }).fill('Prepared by');
  // By keyboard: the table goes two rows down, the text box goes to the first row, so that the text is the header of the report.
  await list.getByRole('button', { name: /^Table/ }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(list.getByRole('button', { name: /^Table, columns A to C, row 3/ })).toBeVisible();
  await list.getByRole('button', { name: /^Text box/ }).first().focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  const textName = (await list.getByRole('button', { name: /^Text box/ }).first().textContent()) ?? '';
  const textRow = Number(/row (\d+)/.exec(textName)?.[1]);
  const tableName = (await list.getByRole('button', { name: /^Table/ }).textContent()) ?? '';
  const tableRow = Number(/row (\d+)/.exec(tableName)?.[1]);
  expect(textRow).toBe(1);
  expect(tableRow).toBe(3);
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('banner').getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('banner').getByText('Unsaved changes')).toHaveCount(0);
  await page.getByRole('banner').getByRole('button', { name: 'Publish' }).click();
  await page.getByRole('dialog', { name: 'Publish v1?' }).getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'v1 published.' })).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: 'Run' }).click();
  await page.locator('input[type=file]').first().setInputFiles(csv);
  await page.getByRole('button', { name: 'Run flow', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Result: run finished' })).toBeVisible({ timeout: 120_000 });
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Download .*\.xlsx$/ }).click()]);
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'dfw-')), download.suggestedFilename());
  await download.saveAs(file);
  const wb = XLSX.read(readFileSync(file));
  const ws = wb.Sheets[wb.SheetNames[0]!]!;
  const cell = (a: string): string => String(ws[a]?.v ?? '');
  // The text box has its token replaced, at the row that the editor listed.
  expect(cell(`A${textRow}`)).toBe('Hours of Journey flow');
  // The table: its header at the row of the editor, then the rows of the file.
  expect(cell(`A${tableRow}`)).toBe('name');
  expect(cell(`B${tableRow}`)).toBe('hours');
  expect(cell(`A${tableRow + 1}`)).toBe('An');
  expect(cell(`A${tableRow + 3}`)).toBe('Chi');
  // The signer title is under the table.
  const all = Object.keys(ws).filter((k) => k[0] !== '!').map((k) => String(ws[k]!.v));
  expect(all).toContain('Prepared by');
});

test('a flow with two sheets: each sheet has its own layout in the editor, and the file has both', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create flow' }).click();
  await page.getByRole('textbox', { name: 'Flow name' }).fill('Two sheets');
  await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
  await page.getByRole('button', { name: 'Add step Input file' }).click();
  await page.getByRole('button', { name: 'Add step Output' }).click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await panel(page).getByRole('button', { name: /^Add sheet/ }).click();
  await page.getByRole('option', { name: /Input file/ }).click();
  const card = (n: number) => panel(page).getByRole('group', { name: `Sheet ${n}`, exact: true });
  const texts = ['First sheet title', 'Second sheet title'];
  for (const n of [1, 2]) {
    await card(n).getByRole('switch', { name: 'Print layout' }).click();
    await card(n).getByRole('button', { name: 'Edit layout' }).click();
    const dialog = page.getByRole('dialog', { name: /Edit layout/ });
    await expect(dialog).toBeVisible();
    await settle(dialog);
    await dialog.getByRole('group', { name: 'Layout tools' }).getByRole('button', { name: 'Text', exact: true }).click();
    await dialog.getByRole('region', { name: 'Properties' }).getByRole('textbox', { name: 'Text' }).fill(texts[n - 1]!);
    await dialog.getByRole('button', { name: 'Apply' }).click();
    await expect(dialog).toBeHidden();
  }
  // Each card opens its own layout.
  await card(1).getByRole('button', { name: 'Edit layout' }).click();
  const again = page.getByRole('dialog', { name: /Edit layout/ });
  await settle(again);
  await expect(again.locator('[data-drawing="print-editor-page"]')).toContainText('First sheet title');
  await expect(again.locator('[data-drawing="print-editor-page"]')).not.toContainText('Second sheet title');
  await again.getByRole('button', { name: 'Cancel' }).click();
  await expect(again).toBeHidden();

  await page.getByRole('banner').getByRole('button', { name: 'Save draft' }).click();
  await page.getByRole('banner').getByRole('button', { name: 'Publish' }).click();
  await page.getByRole('dialog', { name: 'Publish v1?' }).getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'v1 published.' })).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: 'Run' }).click();
  await page.locator('input[type=file]').first().setInputFiles(csv);
  await page.getByRole('button', { name: 'Run flow', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Result: run finished' })).toBeVisible({ timeout: 120_000 });
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Download .*\.xlsx$/ }).click()]);
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'dfw-')), download.suggestedFilename());
  await download.saveAs(file);
  const wb = XLSX.read(readFileSync(file));
  expect(wb.SheetNames).toHaveLength(2);
  const values = (i: number): string[] => Object.entries(wb.Sheets[wb.SheetNames[i]!]!).filter(([k]) => k[0] !== '!').map(([, c]) => String((c as { v: unknown }).v));
  expect(values(0)).toContain('First sheet title');
  expect(values(0)).not.toContain('Second sheet title');
  expect(values(1)).toContain('Second sheet title');
  expect(values(1)).toContain('Chi');
});
