import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// T12.11 (SPEC 19.1): the journey of the List columns step: add it after an Input step, read what it says, and see one row for each column of the
// test file, in the order of the file, with the columns Position and Column name. A second file with other columns gives other rows.
const panel = (page: Page) => page.getByRole('complementary', { name: 'Step settings' });
const csv = (name: string, text: string) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });
const FIRST = 'Code,Name,Amount,Note\nA1,Alpha,10,x\nB2,Beta,20,y\n';
const SECOND = 'Code,Amount,Bonus\nC3,30,5\n';

async function withListStep(page: Page) {
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create flow' }).click();
  await page.getByRole('textbox', { name: 'Flow name' }).fill('List columns journey');
  await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
  await page.getByRole('button', { name: 'Add step Input file' }).click();
  await panel(page).getByRole('tab', { name: 'Test' }).click();
  await panel(page).locator('input[type=file]').first().setInputFiles(csv('first.csv', FIRST));
  await page.getByRole('button', { name: 'Add step List columns' }).click();
}
const rows = async (page: Page) => {
  await panel(page).getByRole('tab', { name: 'Test' }).click();
  await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
  const table = panel(page).getByRole('table', { name: 'Preview rows' });
  await expect(table).toBeVisible({ timeout: 30_000 });
  return {
    heads: await table.locator('thead th').allTextContents(),
    body: await table.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => td.textContent ?? ''))),
  };
};

test('List columns: the step says what its output has, and the preview has one row for each column of the file, in order', async ({ page }) => {
  await withListStep(page);
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await expect(panel(page).getByText('The output has one row for each column of the input', { exact: false })).toBeVisible();
  const tip = panel(page).getByRole('tabpanel').getByRole('button', { name: 'About List columns' }); // the info button
  await tip.click();
  await expect(page.getByText('Use this step to see which columns a file has', { exact: false })).toBeVisible();
  await page.keyboard.press('Escape');
  const r = await rows(page);
  expect(r.heads).toEqual(['Position', 'Column name']);
  expect(r.body).toEqual([['1', 'Code'], ['2', 'Name'], ['3', 'Amount'], ['4', 'Note']]);
});

test('List columns: it follows the test file, and a second file with other columns gives other rows', async ({ page }) => {
  await withListStep(page);
  await page.locator('.react-flow__node').first().click();
  await panel(page).getByRole('tab', { name: 'Test' }).click();
  await panel(page).locator('input[type=file]').first().setInputFiles(csv('second.csv', SECOND));
  await page.locator('.react-flow__node').nth(1).click();
  const r = await rows(page);
  expect(r.body).toEqual([['1', 'Code'], ['2', 'Amount'], ['3', 'Bonus']]);
});
