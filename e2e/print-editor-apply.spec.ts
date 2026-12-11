import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-11T09:00:00+07:00'));
});

// T15.16: "Apply" puts the layout in the settings of the sheet, the version saves and reloads with the same layout, and "Reset layout" goes back.
const panel = (page: Page) => page.getByRole('complementary', { name: 'Step settings' });
const header = (page: Page) => page.getByRole('banner');
const settle = (d: ReturnType<Page['locator']>) => d.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined));

async function flowWithLine(page: Page) {
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create flow' }).click();
  await page.getByRole('textbox', { name: 'Flow name' }).fill('Apply flow');
  await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
  await page.getByRole('button', { name: 'Add step Input file' }).click();
  await page.getByRole('button', { name: 'Add step Output' }).click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await panel(page).getByRole('switch', { name: 'Print layout' }).click();
  await panel(page).getByRole('button', { name: 'Add line' }).click();
  await panel(page).getByRole('textbox', { name: 'Header line 1' }).fill('Monthly report');
}

async function openEditor(page: Page) {
  await panel(page).getByRole('button', { name: 'Edit layout' }).click();
  const dialog = page.getByRole('dialog', { name: /Edit layout/ });
  await expect(dialog).toBeVisible();
  await settle(dialog);
  return dialog;
}

test('a Phase 9 layout opens as objects; Apply stores the canvas; Save, reload and open again show the same objects', async ({ page }) => {
  await flowWithLine(page);
  let dialog = await openEditor(page);
  const list = dialog.getByRole('complementary', { name: 'Objects on the page' });
  // The header line is a text box, the table and the page numbers are objects.
  await expect(list.getByRole('button', { name: /^Text box, columns A to C, row 1/ })).toBeVisible();
  await expect(list.getByRole('button', { name: /^Table/ })).toBeVisible();
  await expect(dialog.getByText(/made in the group Print layout/)).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Apply' })).toBeEnabled();
  await dialog.getByRole('group', { name: 'Layout tools' }).getByRole('button', { name: 'Text', exact: true }).click();
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(dialog).toBeHidden();
  // The group says where the fields went, and the fields that the editor replaced are gone from it.
  await expect(panel(page).locator('[data-edited]')).toContainText('Edited in the layout editor');
  await expect(panel(page).getByRole('region', { name: 'Header lines' })).toHaveCount(0);
  await expect(panel(page).getByRole('region', { name: 'Signatures' })).toHaveCount(0);
  await expect(panel(page).getByRole('switch', { name: 'Page numbers' })).toBeDisabled();
  await expect(header(page).getByText('Unsaved changes')).toBeVisible();
  await header(page).getByRole('button', { name: 'Save draft' }).click();
  await expect(header(page).getByText('Unsaved changes')).toHaveCount(0);
  await page.reload();
  await page.locator('.react-flow__node').filter({ hasText: 'Output' }).first().click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await expect(panel(page).locator('[data-edited]')).toBeVisible();
  dialog = await openEditor(page);
  const again = dialog.getByRole('complementary', { name: 'Objects on the page' });
  await expect(again.getByRole('button', { name: /^Text box/ })).toHaveCount(2);
  await expect(again.getByRole('button', { name: /^Table/ })).toBeVisible();
  await expect(dialog.getByText(/made in the group Print layout/)).toHaveCount(0);
  // With nothing changed, Apply is off.
  await expect(dialog.getByRole('button', { name: 'Apply' })).toBeDisabled();
});

test('Reset layout asks, then removes the canvas and brings back the fields of the group', async ({ page }) => {
  await flowWithLine(page);
  const dialog = await openEditor(page);
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(dialog).toBeHidden();
  await expect(panel(page).locator('[data-edited]')).toBeVisible();
  await panel(page).getByRole('button', { name: 'Reset layout' }).click();
  const ask = page.getByRole('dialog', { name: 'Reset the layout?' });
  await settle(ask);
  await ask.getByRole('button', { name: 'Keep the layout' }).click();
  await expect(panel(page).locator('[data-edited]')).toBeVisible();
  await panel(page).getByRole('button', { name: 'Reset layout' }).click();
  await settle(page.getByRole('dialog', { name: 'Reset the layout?' }));
  await page.getByRole('button', { name: 'Reset layout' }).last().click();
  await expect(panel(page).locator('[data-edited]')).toHaveCount(0);
  await expect(panel(page).getByRole('button', { name: 'Add line' })).toBeVisible();
  await expect(panel(page).getByRole('switch', { name: 'Page numbers' })).toBeEnabled();
});

test('a parameter in the text of a text box still works in the layout that is applied', async ({ page }) => {
  await flowWithLine(page);
  const dialog = await openEditor(page);
  await dialog.getByRole('button', { name: /^Text box, columns A to C, row 1/ }).click();
  const text = dialog.getByRole('region', { name: 'Properties' }).getByRole('textbox', { name: 'Text' });
  await text.fill('Report {flow} for {param:month}');
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(dialog).toBeHidden();
  await expect(panel(page).locator('[data-edited]')).toBeVisible();
  const again = await openEditor(page);
  await again.getByRole('button', { name: /^Text box, columns A to C, row 1/ }).click();
  await expect(again.getByRole('region', { name: 'Properties' }).getByRole('textbox', { name: 'Text' })).toHaveValue('Report {flow} for {param:month}');
});
