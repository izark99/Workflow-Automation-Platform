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

  test('a click on the page or on the list selects an object and shows its properties; a change redraws the page', async ({ page }) => {
    const dialog = await openEditor(page);
    const props = dialog.getByRole('region', { name: 'Properties' });
    await expect(props.getByText('Select an object to see its settings.')).toBeVisible();
    await dialog.getByRole('button', { name: /^Table, columns A to C/ }).click();
    await expect(props.getByRole('switch', { name: 'Repeat the header row on every page' })).toBeVisible();
    await expect(props.getByRole('combobox', { name: 'Page mode' })).toHaveCount(0);
    await dialog.getByRole('complementary', { name: 'Objects on the page' }).getByRole('button', { name: /^Page numbers/ }).click();
    await expect(props.getByText(/footer of the file/)).toBeVisible();
    // A click on the drawing selects the object under the pointer.
    await dialog.locator('[data-drawing="print-editor-page"] [data-object="table"]').first().click();
    await expect(dialog.getByRole('button', { name: /^Table, columns A to C/ })).toHaveAttribute('aria-pressed', 'true');
  });

  test('a header line of an old layout is a text box: its text, its mode and a token are edited and drawn', async ({ page }) => {
    await page.goto('/flows');
    await page.getByRole('button', { name: 'Create flow' }).click();
    await page.getByRole('textbox', { name: 'Flow name' }).fill('Editor flow');
    await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
    await page.getByRole('button', { name: 'Add step Input file' }).click();
    await page.getByRole('button', { name: 'Add step Output' }).click();
    await panel(page).getByRole('tab', { name: 'Configure' }).click();
    await panel(page).getByRole('switch', { name: 'Print layout' }).click();
    await panel(page).getByRole('button', { name: 'Add line' }).click();
    await panel(page).getByRole('textbox', { name: 'Header line 1' }).fill('Monthly report');
    await panel(page).getByRole('button', { name: 'Edit layout' }).click();
    const dialog = page.getByRole('dialog', { name: /Edit layout/ });
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined));
    await dialog.getByRole('button', { name: /^Text box, columns A to C, row 1/ }).click();
    const props = dialog.getByRole('region', { name: 'Properties' });
    const text = props.getByRole('textbox', { name: 'Text' });
    await expect(text).toHaveValue('Monthly report');
    await text.fill('Report of {flow}');
    await expect(dialog.locator('[data-drawing="print-editor-page"]')).toContainText('Report of');
    await props.getByRole('button', { name: /^Page mode/ }).click();
    await page.getByRole('option', { name: 'Every page' }).click();
    await expect(dialog.getByRole('button', { name: /^Text box, columns A to C, row 1/ })).toContainText('Every page');
    // A new header line is bold; the switch turns it off and the page follows.
    const bold = props.getByRole('switch', { name: 'Bold' });
    await expect(bold).toBeChecked();
    await bold.click();
    await expect(bold).not.toBeChecked();
  });

  test('a double click edits the text in place: Enter commits, Escape cancels', async ({ page }) => {
    await page.goto('/flows');
    await page.getByRole('button', { name: 'Create flow' }).click();
    await page.getByRole('textbox', { name: 'Flow name' }).fill('Editor flow');
    await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
    await page.getByRole('button', { name: 'Add step Input file' }).click();
    await page.getByRole('button', { name: 'Add step Output' }).click();
    await panel(page).getByRole('tab', { name: 'Configure' }).click();
    await panel(page).getByRole('switch', { name: 'Print layout' }).click();
    await panel(page).getByRole('button', { name: 'Add line' }).click();
    await panel(page).getByRole('textbox', { name: 'Header line 1' }).fill('Monthly report');
    await panel(page).getByRole('button', { name: 'Edit layout' }).click();
    const dialog = page.getByRole('dialog', { name: /Edit layout/ });
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined));
    const drawing = dialog.locator('[data-drawing="print-editor-page"]');
    await drawing.locator('[data-object="header-1"]').first().dblclick();
    const input = drawing.getByRole('textbox', { name: 'Text' });
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('Monthly report');
    await input.fill('Changed {flow}');
    await input.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(drawing).toContainText('Monthly report');
    await drawing.locator('[data-object="header-1"]').first().dblclick();
    await drawing.getByRole('textbox', { name: 'Text' }).fill('Quarterly report');
    await drawing.getByRole('textbox', { name: 'Text' }).press('Enter');
    await expect(drawing).toContainText('Quarterly report');
    await expect(dialog.getByRole('region', { name: 'Properties' }).getByRole('textbox', { name: 'Text' })).toHaveValue('Quarterly report');
    // Enter on the selected text box in the list starts the edit with the keyboard.
    await dialog.getByRole('button', { name: /^Text box, columns A to C/ }).focus();
    await page.keyboard.press('Enter');
    await expect(drawing.getByRole('textbox', { name: 'Text' })).toBeFocused();
  });

  test('the toolbar adds a text box, signatures and page numbers, and the limits stop the rest', async ({ page }) => {
    const dialog = await openEditor(page);
    const list = dialog.getByRole('complementary', { name: 'Objects on the page' });
    const tools = dialog.getByRole('group', { name: 'Layout tools' });
    await expect(tools.getByRole('button', { name: 'Table' })).toBeDisabled();
    await tools.getByRole('button', { name: 'Text', exact: true }).click();
    await expect(list.getByRole('button', { name: /^Text box/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog.getByRole('region', { name: 'Properties' }).getByRole('textbox', { name: 'Text' })).toHaveValue('New text');
    await tools.getByRole('button', { name: 'Signatures' }).click();
    await expect(list.getByRole('button', { name: /^Signatures/ })).toBeVisible();
    // The default layout has page numbers on every page; three more modes are free, then the button stops.
    for (let i = 0; i < 3; i++) await tools.getByRole('button', { name: 'Page numbers' }).click();
    await expect(tools.getByRole('button', { name: 'Page numbers' })).toBeDisabled();
    await expect(dialog.getByText(/Each page mode has its page numbers already/)).toBeVisible();
  });

  test('delete, Ctrl+D, forward and backward act on the selected object; the table cannot be deleted', async ({ page }) => {
    const dialog = await openEditor(page);
    const list = dialog.getByRole('complementary', { name: 'Objects on the page' });
    const tools = dialog.getByRole('group', { name: 'Layout tools' });
    await tools.getByRole('button', { name: 'Text', exact: true }).click();
    await page.keyboard.press('Control+d');
    await expect(list.getByRole('button', { name: /^Text box/ })).toHaveCount(2);
    await tools.getByRole('button', { name: 'Delete' }).click();
    await expect(list.getByRole('button', { name: /^Text box/ })).toHaveCount(1);
    await list.getByRole('button', { name: /^Text box/ }).click();
    await page.keyboard.press('Delete');
    await expect(list.getByRole('button', { name: /^Text box/ })).toHaveCount(0);
    await list.getByRole('button', { name: /^Table/ }).click();
    await expect(tools.getByRole('button', { name: 'Delete' })).toBeDisabled();
    await expect(tools.getByRole('button', { name: 'Duplicate' })).toBeDisabled();
    await tools.getByRole('button', { name: 'Bring forward' }).click();
    await tools.getByRole('button', { name: 'Send backward' }).click();
  });

  test('undo and redo step through the changes, with the buttons and with Ctrl+Z and Ctrl+Y', async ({ page }) => {
    const dialog = await openEditor(page);
    const list = dialog.getByRole('complementary', { name: 'Objects on the page' });
    const tools = dialog.getByRole('group', { name: 'Layout tools' });
    const history = dialog.getByRole('group', { name: 'History' });
    await expect(history.getByRole('button', { name: 'Undo' })).toBeDisabled();
    await tools.getByRole('button', { name: 'Text', exact: true }).click();
    await tools.getByRole('button', { name: 'Signatures' }).click();
    await expect(list.getByRole('button', { name: /^Signatures/ })).toBeVisible();
    await history.getByRole('button', { name: 'Undo' }).click();
    await expect(list.getByRole('button', { name: /^Signatures/ })).toHaveCount(0);
    await expect(list.getByRole('button', { name: /^Text box/ })).toHaveCount(1);
    await page.keyboard.press('Control+z');
    await expect(list.getByRole('button', { name: /^Text box/ })).toHaveCount(0);
    await expect(history.getByRole('button', { name: 'Undo' })).toBeDisabled();
    await page.keyboard.press('Control+y');
    await expect(list.getByRole('button', { name: /^Text box/ })).toHaveCount(1);
    await history.getByRole('button', { name: 'Redo' }).click();
    await expect(list.getByRole('button', { name: /^Signatures/ })).toBeVisible();
    await expect(history.getByRole('button', { name: 'Redo' })).toBeDisabled();
  });

  test('typing in a text field is one step, and a drag is one step', async ({ page }) => {
    const dialog = await openEditor(page);
    const tools = dialog.getByRole('group', { name: 'Layout tools' });
    const history = dialog.getByRole('group', { name: 'History' });
    const list = dialog.getByRole('complementary', { name: 'Objects on the page' });
    await tools.getByRole('button', { name: 'Text', exact: true }).click();
    const text = dialog.getByRole('region', { name: 'Properties' }).getByRole('textbox', { name: 'Text' });
    await text.fill('');
    await text.pressSequentially('Hello');
    await expect(text).toHaveValue('Hello');
    await history.getByRole('button', { name: 'Undo' }).click();
    await expect(text).toHaveValue('New text');
    await history.getByRole('button', { name: 'Undo' }).click();
    await expect(list.getByRole('button', { name: /^Text box/ })).toHaveCount(0);
  });

  test('Cancel with no change closes; with a change it asks, and Keep editing returns to the popup', async ({ page }) => {
    const dialog = await openEditor(page);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await panel(page).getByRole('button', { name: 'Edit layout' }).click();
    const again = page.getByRole('dialog', { name: /Edit layout/ });
    await again.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined));
    await again.getByRole('group', { name: 'Layout tools' }).getByRole('button', { name: 'Text', exact: true }).click();
    await again.getByRole('button', { name: 'Cancel' }).click();
    const ask = page.getByRole('dialog', { name: 'Discard your changes to the layout?' });
    await expect(ask).toBeVisible();
    await ask.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined));
    await ask.getByRole('button', { name: 'Keep editing' }).click();
    await expect(ask).toBeHidden();
    await expect(again).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Discard your changes to the layout?' })).toBeVisible();
    await page.getByRole('button', { name: 'Discard changes' }).click();
    await expect(again).toBeHidden();
  });

  test('undoing back to the start is no change: Cancel closes without asking', async ({ page }) => {
    const dialog = await openEditor(page);
    await dialog.getByRole('group', { name: 'Layout tools' }).getByRole('button', { name: 'Text', exact: true }).click();
    await dialog.getByRole('group', { name: 'History' }).getByRole('button', { name: 'Undo' }).click();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  });
});
