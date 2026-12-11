import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-11T09:00:00+07:00'));
});

// T15.8: the popup of the print layout editor, read-only (SPEC 22.1).
const panel = (page: Page) => page.getByRole('complementary', { name: 'Step settings' });

async function openEditor(page: Page) {
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create flow' }).click();
  await page.getByRole('textbox', { name: 'Flow name' }).fill('Editor flow');
  await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
  await page.getByRole('button', { name: 'Add step Input file' }).click();
  await page.getByRole('button', { name: 'Add step Output' }).click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await panel(page).getByRole('switch', { name: 'Print layout' }).click();
  await panel(page).getByRole('button', { name: 'Edit layout' }).click();
  const dialog = page.getByRole('dialog', { name: /Edit layout/ });
  await expect(dialog).toBeVisible();
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined));
  return dialog;
}

test.describe('Print layout editor popup', () => {
  test('opens on a flow with no layout with the table on the page, and lists the objects by name', async ({ page }) => {
    const dialog = await openEditor(page);
    const drawing = dialog.locator('[data-drawing="print-editor-page"]');
    await expect(drawing).toHaveCount(1);
    await expect(drawing.locator('[data-user-content]').first()).toBeVisible();
    const objects = dialog.getByRole('complementary', { name: 'Objects on the page' });
    await expect(objects.getByText(/^Table, columns A to C, row 1/)).toBeVisible();
    await expect(objects.getByText(/^Page numbers, in the footer/)).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Apply' })).toBeDisabled();
  });

  test('Show grid adds the grid lines and Show all pages keeps the page', async ({ page }) => {
    const dialog = await openEditor(page);
    expect(await dialog.locator('[data-grid]').count()).toBe(0);
    await dialog.getByRole('switch', { name: 'Show grid' }).click();
    expect(await dialog.locator('[data-grid]').count()).toBeGreaterThan(0);
    await dialog.getByRole('switch', { name: 'Show all pages' }).click();
    await expect(dialog.locator('[data-drawing="print-editor-page"]')).toHaveCount(1);
  });

  test('the zoom bar works and Cancel closes the popup without a change', async ({ page }) => {
    const dialog = await openEditor(page);
    const region = dialog.getByRole('region', { name: 'Layout page' });
    const before = Number(await region.getAttribute('data-zoom-level'));
    await dialog.getByRole('button', { name: 'Zoom in' }).click();
    expect(Number(await region.getAttribute('data-zoom-level'))).toBeGreaterThan(before);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(panel(page).getByRole('button', { name: 'Edit layout' })).toBeVisible();
  });
});
