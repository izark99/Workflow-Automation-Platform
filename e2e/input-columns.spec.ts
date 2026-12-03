import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { REF_FLOW, seedReferenceStep } from './reference-step-flow';

// T12.7 (SPEC 19.2): the three modes of the columns of an Input step on the Configure tab, and what a second file with other columns does.
const panel = (page: Page) => page.getByRole('complementary', { name: 'Step settings' });
const csv = (name: string, text: string) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });
const modes = (page: Page) => panel(page).getByRole('radiogroup', { name: 'Columns' });
const mode = (page: Page, name: string) => modes(page).getByRole('radio', { name, exact: true });
const FIRST = 'Code,Name,Amount,Note\nA1,Alpha,10,x\nB2,Beta,20,y\n';
const SECOND = 'Code,Amount,Bonus\nC3,30,5\n';

async function inputStep(page: Page) {
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create flow' }).click();
  await page.getByRole('textbox', { name: 'Flow name' }).fill('Columns test');
  await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
  await page.getByRole('button', { name: 'Add step Input file' }).click();
  await panel(page).getByRole('tab', { name: 'Test' }).click();
  await panel(page).locator('input[type=file]').first().setInputFiles(csv('first.csv', FIRST));
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
}
const preview = async (page: Page) => {
  await panel(page).getByRole('tab', { name: 'Test' }).click();
  await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
};
const heads = (page: Page) => panel(page).getByRole('table', { name: 'Preview rows' }).locator('thead th').allTextContents();
const clickAway = async (page: Page, id: string) => {
  await page.getByRole('button', { name: `Add step ${id}` }).click();
  await page.locator('.react-flow__node').first().click();
};

test('the choice has the three modes in order, starts on All columns, and shows a list only for the other two', async ({ page }) => {
  await inputStep(page);
  await expect(modes(page).getByRole('radio')).toHaveText(['All columns', 'Chosen columns', 'All columns except']);
  await expect(mode(page, 'All columns')).toHaveAttribute('aria-checked', 'true');
  await expect(panel(page).getByRole('group', { name: 'Columns the file must have' })).toHaveCount(0);
  await expect(panel(page).getByRole('group', { name: 'Columns to leave out' })).toHaveCount(0);
  await mode(page, 'Chosen columns').click();
  await expect(panel(page).getByRole('group', { name: 'Columns the file must have' })).toBeVisible();
  await mode(page, 'All columns except').click();
  await expect(panel(page).getByRole('group', { name: 'Columns to leave out' })).toBeVisible();
});

test('the arrows move inside the choice and choose; Tab leaves it with one stop', async ({ page }) => {
  await inputStep(page);
  await mode(page, 'All columns').focus();
  await page.keyboard.press('ArrowRight');
  await expect(mode(page, 'Chosen columns')).toHaveAttribute('aria-checked', 'true');
  await expect(mode(page, 'Chosen columns')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(mode(page, 'All columns except')).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(mode(page, 'All columns')).toHaveAttribute('aria-checked', 'true');
  await expect(mode(page, 'Chosen columns')).toHaveAttribute('tabindex', '-1');
});

test('Chosen columns: Add all columns of the test file fills the list in the order of the file, and the preview has only those', async ({ page }) => {
  await inputStep(page);
  await mode(page, 'Chosen columns').click();
  await panel(page).getByRole('button', { name: 'Add all columns of the test file' }).click();
  const list = panel(page).getByRole('group', { name: 'Columns the file must have' });
  for (const n of ['Code', 'Name', 'Amount', 'Note']) await expect(list.getByText(n, { exact: true })).toBeVisible({ timeout: 30_000 });
  await panel(page).getByRole('button', { name: 'Remove Name from Columns the file must have' }).click();
  await panel(page).getByRole('button', { name: 'Remove Note from Columns the file must have' }).click();
  await preview(page);
  await expect.poll(() => heads(page), { timeout: 30_000 }).toEqual(['Code', 'Amount']);
});

test('All columns except: the preview leaves them out, and a name that the file lacks is marked once the file is loaded', async ({ page }) => {
  await inputStep(page);
  await mode(page, 'All columns except').click();
  const list = panel(page).getByRole('group', { name: 'Columns to leave out' });
  for (const n of ['Note', 'Salary']) {
    await list.getByRole('textbox', { name: 'Column name' }).fill(n);
    await list.getByRole('button', { name: 'Add', exact: true }).click();
  }
  await panel(page).getByRole('button', { name: 'Load columns from the test file' }).click();
  await expect(list.getByText('not in the test file')).toHaveCount(1, { timeout: 30_000 });
  await preview(page);
  await expect.poll(() => heads(page), { timeout: 30_000 }).toEqual(['Code', 'Name', 'Amount']);
});

test('both lists are kept when the mode changes, and only the list of the mode in use is saved', async ({ page }) => {
  await inputStep(page);
  await mode(page, 'Chosen columns').click();
  const chosen = panel(page).getByRole('group', { name: 'Columns the file must have' });
  await chosen.getByRole('textbox', { name: 'Column name' }).fill('Code');
  await chosen.getByRole('button', { name: 'Add', exact: true }).click();
  await mode(page, 'All columns except').click();
  const left = panel(page).getByRole('group', { name: 'Columns to leave out' });
  await left.getByRole('textbox', { name: 'Column name' }).fill('Note');
  await left.getByRole('button', { name: 'Add', exact: true }).click();
  await mode(page, 'Chosen columns').click();
  await expect(chosen.getByText('Code', { exact: true })).toBeVisible();
  await mode(page, 'All columns except').click();
  await expect(left.getByText('Note', { exact: true })).toBeVisible();
  await preview(page);
  await expect.poll(() => heads(page), { timeout: 30_000 }).toEqual(['Code', 'Name', 'Amount']);
});

test('a second file with other columns: All columns and All columns except follow it, Chosen columns stops with the message', async ({ page }) => {
  await inputStep(page);
  const second = async () => {
    await panel(page).getByRole('tab', { name: 'Test' }).click();
    await panel(page).locator('input[type=file]').first().setInputFiles(csv('second.csv', SECOND));
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
  };
  const back = () => panel(page).getByRole('tab', { name: 'Configure' }).click();
  // All columns: the new file's own columns.
  await second();
  await expect.poll(() => heads(page), { timeout: 30_000 }).toEqual(['Code', 'Amount', 'Bonus']);
  await back();
  // All columns except Note (the file has no Note): nothing is left out, and nothing stops.
  await mode(page, 'All columns except').click();
  const left = panel(page).getByRole('group', { name: 'Columns to leave out' });
  await left.getByRole('textbox', { name: 'Column name' }).fill('Note');
  await left.getByRole('button', { name: 'Add', exact: true }).click();
  await panel(page).getByRole('tab', { name: 'Test' }).click();
  await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
  await expect.poll(() => heads(page), { timeout: 30_000 }).toEqual(['Code', 'Amount', 'Bonus']);
  await back();
  // Chosen columns Code, Name: the second file has no Name, so the run stops and says which column is missing.
  await mode(page, 'Chosen columns').click();
  const chosen = panel(page).getByRole('group', { name: 'Columns the file must have' });
  for (const n of ['Code', 'Name']) {
    await chosen.getByRole('textbox', { name: 'Column name' }).fill(n);
    await chosen.getByRole('button', { name: 'Add', exact: true }).click();
  }
  await panel(page).getByRole('tab', { name: 'Test' }).click();
  await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
  await expect(panel(page).getByText(/"Name"/)).toBeVisible({ timeout: 30_000 });
});

test('the choice and the lists are saved on the step and read back after the step is selected again', async ({ page }) => {
  await inputStep(page);
  await mode(page, 'All columns except').click();
  const left = panel(page).getByRole('group', { name: 'Columns to leave out' });
  await left.getByRole('textbox', { name: 'Column name' }).fill('Note');
  await left.getByRole('button', { name: 'Add', exact: true }).click();
  await clickAway(page, 'Output');
  await page.locator('.react-flow__node').filter({ hasText: 'Input file' }).first().click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await expect(mode(page, 'All columns except')).toHaveAttribute('aria-checked', 'true');
  await expect(panel(page).getByRole('group', { name: 'Columns to leave out' }).getByText('Note', { exact: true })).toBeVisible();
});

test('on a published version the choice and the lists are disabled, and nothing can be changed', async ({ page }) => {
  await seedReferenceStep(page, {
    status: 'published',
    schemaVersion: 7,
    nodes: [{ id: 'in', type: 'input_file', label: 'People', position: { x: 0, y: 0 }, settings: { key: 'people', headerRow: 1, exclude: ['Note'] } }, { id: 'out', type: 'output', label: 'Out', position: { x: 0, y: 160 }, settings: { file: 'R', format: 'xlsx', sheet: 'S' } }],
  });
  await page.goto(REF_FLOW);
  await page.locator('.react-flow__node').filter({ has: page.getByText('People', { exact: true }) }).click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await expect(mode(page, 'All columns except')).toHaveAttribute('aria-checked', 'true');
  for (const name of ['All columns', 'Chosen columns', 'All columns except']) await expect(mode(page, name)).toBeDisabled();
  const left = panel(page).getByRole('group', { name: 'Columns to leave out' });
  await expect(left.getByText('Note', { exact: true })).toBeVisible();
  await expect(left.getByRole('textbox', { name: 'Column name' })).toBeDisabled();
  await expect(panel(page).getByRole('button', { name: 'Remove Note from Columns to leave out' })).toBeDisabled();
});
