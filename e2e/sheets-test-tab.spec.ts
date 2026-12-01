import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// T10.10: the Output card on the canvas and the sheet tabs of the Test tab (SPEC 17.2 items 8 and 11).
const panel = (page: Page) => page.getByRole('complementary', { name: 'Step settings' });
const addStep = (page: Page, name: string) => page.getByRole('button', { name: `Add step ${name}` }).click();
const DATA = `name,hours\n${Array.from({ length: 12 }, (_, i) => `Person ${i + 1},${i + 1}`).join('\n')}\n`;
const csv = { name: 'data.csv', mimeType: 'text/csv', buffer: Buffer.from(DATA) };

/** Input -> Filter (hours over 8) -> Output with two sheets (Match, then No match); the first sheet has a print layout. */
async function setup(page: Page) {
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create flow' }).click();
  await page.getByRole('textbox', { name: 'Flow name' }).fill('Sheet tabs');
  await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
  await addStep(page, 'Input file');
  await addStep(page, 'Filter');
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await panel(page).getByRole('textbox', { name: 'Condition' }).fill('[hours] > 8');
  await addStep(page, 'Output');
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await panel(page).getByRole('textbox', { name: 'Sheet name' }).fill('Over 8');
  await panel(page).getByRole('switch', { name: 'Print layout' }).click();
  await panel(page).getByRole('button', { name: /^Add sheet/ }).click();
  await page.getByRole('option', { name: /Filter/ }).nth(1).click();
  await panel(page).getByRole('group', { name: 'Sheet 2', exact: true }).getByRole('textbox', { name: 'Sheet name' }).fill('Rest');
}
const tabs = (page: Page) => panel(page).getByRole('tablist', { name: 'Sheets of the file' });

test.describe('Sheets on the canvas and on the Test tab', () => {
  test('the Output card says how many sheets it writes when there are several', async ({ page }) => {
    await setup(page);
    const card = page.locator('.react-flow__node').last();
    await expect(card).toContainText('2 sheets');
    // The line under the canvas counts the sheets of the step, not only the Output steps (UI audit P10, finding 1).
    await expect(page.getByText('3 steps, 2 output sheets')).toBeVisible();
    await card.click();
    await panel(page).getByRole('tab', { name: 'Configure' }).click();
    await panel(page).getByRole('group', { name: 'Sheet 2', exact: true }).getByRole('button', { name: 'Remove sheet' }).click();
    await expect(card).not.toContainText('sheets');
  });

  test('the Test tab has one tab for each sheet, and the table follows the selected tab', async ({ page }) => {
    await setup(page);
    await panel(page).getByRole('tab', { name: 'Test' }).click();
    await panel(page).locator('input[type=file]').first().setInputFiles(csv);
    await expect(tabs(page).getByRole('tab')).toHaveText(['Over 8', 'Rest']);
    await expect(tabs(page).getByRole('tab', { name: 'Over 8' })).toHaveAttribute('aria-selected', 'true');
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    const rows = panel(page).getByRole('table', { name: 'Preview rows' }).locator('tbody tr');
    await expect(rows).toHaveCount(4, { timeout: 30_000 });
    await expect(rows.first()).toContainText('Person 9');
    // The other sheet: the rows that do not match, read at once because a preview was already shown.
    await tabs(page).getByRole('tab', { name: 'Rest' }).click();
    await expect(rows).toHaveCount(8, { timeout: 30_000 });
    await expect(rows.first()).toContainText('Person 1');
    await expect(tabs(page).getByRole('tab', { name: 'Rest' })).toHaveAttribute('aria-selected', 'true');
  });

  test('the print preview is the one of the selected sheet: the first sheet has a layout and the second has none', async ({ page }) => {
    await setup(page);
    await panel(page).getByRole('tab', { name: 'Test' }).click();
    await panel(page).locator('input[type=file]').first().setInputFiles(csv);
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    const preview = panel(page).getByRole('region', { name: 'Print preview' });
    await expect(preview.getByRole('img').first()).toBeVisible({ timeout: 30_000 });
    await tabs(page).getByRole('tab', { name: 'Rest' }).click();
    await expect(panel(page).getByRole('table', { name: 'Preview rows' }).locator('tbody tr')).toHaveCount(8, { timeout: 30_000 });
    await expect(preview).toHaveCount(0);
    await tabs(page).getByRole('tab', { name: 'Over 8' }).click();
    await expect(preview.getByRole('img').first()).toBeVisible({ timeout: 30_000 });
  });

  test('the arrow keys move between the tabs, and a step with one sheet has no tabs', async ({ page }) => {
    await setup(page);
    await panel(page).getByRole('tab', { name: 'Test' }).click();
    await tabs(page).getByRole('tab', { name: 'Over 8' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs(page).getByRole('tab', { name: 'Rest' })).toHaveAttribute('aria-selected', 'true');
    await panel(page).getByRole('tab', { name: 'Configure' }).click();
    await panel(page).getByRole('group', { name: 'Sheet 2', exact: true }).getByRole('button', { name: 'Remove sheet' }).click();
    await panel(page).getByRole('tab', { name: 'Test' }).click();
    await expect(tabs(page)).toHaveCount(0);
  });

  test('a step with a problem in its sheets shows it on the Test tab and does not run', async ({ page }) => {
    await setup(page);
    await panel(page).getByRole('group', { name: 'Sheet 2', exact: true }).getByRole('textbox', { name: 'Sheet name' }).fill('over 8');
    await panel(page).getByRole('tab', { name: 'Test' }).click();
    await expect(panel(page).getByRole('alert')).toContainText('same name');
    await expect(panel(page).getByRole('button', { name: 'Preview first rows' })).toBeDisabled();
  });
});
