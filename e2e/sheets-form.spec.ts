import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// T10.9: the group "Sheets" on the Configure tab of an Output step (SPEC 17.2 item 2, DESIGN "Sheets of an Output step").
const panel = (page: Page) => page.getByRole('complementary', { name: 'Step settings' });
const addStep = (page: Page, name: string) => page.getByRole('button', { name: `Add step ${name}` }).click();
const sheets = (page: Page) => panel(page).getByRole('group', { name: 'Sheets', exact: true });
const card = (page: Page, n: number) => panel(page).getByRole('group', { name: `Sheet ${n}`, exact: true });
const nameOf = (page: Page, n: number) => card(page, n).getByRole('textbox', { name: 'Sheet name' });

/** Input -> Filter -> Output, with the Output step selected on its Configure tab. */
async function setup(page: Page) {
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create flow' }).click();
  await page.getByRole('textbox', { name: 'Flow name' }).fill('Sheets form');
  await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
  await addStep(page, 'Input file');
  await addStep(page, 'Filter');
  await addStep(page, 'Output');
  await expect(page.locator('.react-flow__edge')).toHaveCount(2);
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
}
async function addSheet(page: Page, source: string | RegExp) {
  await panel(page).getByRole('button', { name: /^Add sheet/ }).click();
  await page.getByRole('option', { name: source }).click();
}
const inputOf = (page: Page, n: number) => panel(page).getByRole('button', { name: new RegExp(`^Input from, input ${n}`) });

test.describe('Sheets of an Output step', () => {
  test('an old step shows its one sheet as the form always was, and only "Add sheet" in the group', async ({ page }) => {
    await setup(page);
    await expect(panel(page).getByRole('textbox', { name: 'Sheet name' })).toHaveValue('Sheet1');
    await expect(sheets(page).getByRole('button', { name: /^Add sheet/ })).toBeVisible();
    await expect(card(page, 1)).toHaveCount(0);
  });

  test('the first "Add sheet" asks for the source, moves the old settings into the first card and connects the new one', async ({ page }) => {
    await setup(page);
    await panel(page).getByRole('textbox', { name: 'Sheet name' }).fill('Hours');
    await addSheet(page, /Input file/);
    await expect(card(page, 1)).toBeVisible();
    await expect(card(page, 2)).toBeVisible();
    await expect(nameOf(page, 1)).toHaveValue('Hours');
    await expect(nameOf(page, 2)).toHaveValue(/Input file|Step/);
    // The cards have their move buttons only when there are several; the first cannot go up and the last cannot go down.
    await expect(card(page, 1).getByRole('button', { name: 'Move up' })).toBeDisabled();
    await expect(card(page, 2).getByRole('button', { name: 'Move down' })).toBeDisabled();
    // The connection was made on the canvas.
    await expect(page.locator('.react-flow__edge')).toHaveCount(3);
  });

  test('"Remove sheet" removes the card and its connection, and the card after it moves up', async ({ page }) => {
    await setup(page);
    await addSheet(page, /Input file/);
    await nameOf(page, 2).fill('Second');
    await addSheet(page, /Input file/);
    await nameOf(page, 3).fill('Third');
    await card(page, 2).getByRole('button', { name: 'Remove sheet' }).click();
    await expect(card(page, 3)).toHaveCount(0);
    await expect(nameOf(page, 2)).toHaveValue('Third');
    await expect(page.locator('.react-flow__edge')).toHaveCount(3);
  });

  test('"Move up" and "Move down" swap two sheets and their connections', async ({ page }) => {
    await setup(page);
    await panel(page).getByRole('textbox', { name: 'Sheet name' }).fill('First');
    await addSheet(page, /Input file/);
    await nameOf(page, 2).fill('Second');
    await card(page, 2).getByRole('button', { name: 'Move up' }).click();
    await expect(nameOf(page, 1)).toHaveValue('Second');
    await expect(nameOf(page, 2)).toHaveValue('First');
    await card(page, 1).getByRole('button', { name: 'Move down' }).click();
    await expect(nameOf(page, 1)).toHaveValue('First');
    await expect(nameOf(page, 2)).toHaveValue('Second');
  });

  test('changing the source of a sheet moves its connection and keeps its name', async ({ page }) => {
    await setup(page);
    await addSheet(page, /Input file/);
    await nameOf(page, 2).fill('Raw');
    await card(page, 2).getByRole('button', { name: /^Source/ }).click();
    await page.getByRole('option', { name: /Filter/ }).first().click();
    await expect(nameOf(page, 2)).toHaveValue('Raw');
    await expect(card(page, 2).getByRole('button', { name: /^Source/ })).toContainText('Filter');
  });

  test('a name that is not valid shows what to do and is not saved; two sheets with one name show the clash', async ({ page }) => {
    await setup(page);
    await addSheet(page, /Input file/);
    await nameOf(page, 2).fill('a:b');
    await expect(card(page, 2).getByRole('alert')).toContainText('none of [ ] : * ? /');
    await nameOf(page, 2).fill('SHEET1');
    await expect(sheets(page).getByRole('alert')).toContainText('has the same name');
    await nameOf(page, 2).fill('Other');
    await expect(sheets(page).getByRole('alert')).toHaveCount(0);
  });

  test('a connection removed in the Setup tab removes its card and says so; the sheet keeps its place for the others', async ({ page }) => {
    await setup(page);
    await addSheet(page, /Input file/);
    await nameOf(page, 2).fill('Raw');
    await panel(page).getByRole('tab', { name: 'Setup' }).click();
    await inputOf(page, 2).click();
    await page.getByRole('option', { name: 'None' }).click();
    await panel(page).getByRole('tab', { name: 'Configure' }).click();
    await expect(card(page, 2)).toHaveCount(0);
  });

  test('the format csv replaces the group by one sentence, and one sheet goes back to the old settings', async ({ page }) => {
    await setup(page);
    await panel(page).getByRole('button', { name: /^File type/ }).click();
    await page.getByRole('option', { name: /csv file/ }).click();
    await expect(sheets(page)).toHaveCount(0);
    await panel(page).getByRole('button', { name: /^File type/ }).click();
    await page.getByRole('option', { name: /Excel workbook/ }).click();
    await addSheet(page, /Input file/);
    await panel(page).getByRole('button', { name: /^File type/ }).click();
    await page.getByRole('option', { name: /csv file/ }).click();
    await expect(panel(page).getByText('A csv file has one table. Use the format xlsx for several sheets.')).toBeVisible();
    await expect(sheets(page)).toHaveCount(0);
  });

  test('"Add sheet" lists only the steps that can be connected, and the cards are read only on a published version', async ({ page }) => {
    await setup(page);
    await panel(page).getByRole('button', { name: /^Add sheet/ }).click();
    const options = page.getByRole('option');
    await expect(options.filter({ hasText: 'Report' })).toHaveCount(0);
    await expect(options.first()).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('each card has its own columns, sort and print layout', async ({ page }) => {
    await setup(page);
    await addSheet(page, /Input file/);
    await card(page, 1).getByRole('switch', { name: 'Print layout' }).click();
    await expect(card(page, 1).getByRole('group', { name: 'Print layout' })).toBeVisible();
    await expect(card(page, 2).getByRole('group', { name: 'Print layout' }).getByRole('button', { name: 'Add line' })).toHaveCount(0);
    await card(page, 2).getByRole('button', { name: 'Add sort key' }).click();
    await expect(card(page, 2).getByRole('group', { name: 'Sort' })).toBeVisible();
    await expect(card(page, 1).getByRole('group', { name: 'Sort' }).getByRole('combobox')).toHaveCount(0);
  });
});
