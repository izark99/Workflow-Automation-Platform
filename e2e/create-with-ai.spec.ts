import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Phase 13, SPEC 20.7 points 1 to 3: the dialog "Create with AI", steps "Describe" and "Give it to the AI".
const SENTINEL = 'CELL-VALUE-7d3f9';
const REQUEST = 'In the timesheet, keep the rows where Hours is more than 8 and give me an Excel file with those rows.';
const CSV = `Mã NV,Họ và tên,Hours,"He said ""hi"""\n${SENTINEL},${SENTINEL}-name,9,${SENTINEL}-x\nE2,Bob,7,y\n`;

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Create a flow with AI' });
const briefBox = (page: Page) => dialog(page).getByRole('textbox', { name: 'The brief for the AI' });

async function open(page: Page) {
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create with AI' }).click();
  await expect(dialog(page)).toBeVisible();
}

async function describe(page: Page) {
  await dialog(page).getByRole('textbox', { name: 'What should the flow do?' }).fill(REQUEST);
}

async function addCsv(page: Page) {
  await dialog(page).locator('input[type=file]').setInputFiles({ name: 'Giờ công.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
  await expect(dialog(page).getByRole('article', { name: 'Giờ công.csv' })).toBeVisible();
  await expect(dialog(page).getByRole('button', { name: 'Hours', pressed: true })).toBeVisible();
}

test('the button opens the dialog with three steps, and "Make the brief" needs 20 characters', async ({ page }) => {
  await open(page);
  const steps = dialog(page).getByRole('list', { name: 'Steps' });
  await expect(steps.getByRole('listitem')).toHaveCount(3);
  await expect(steps.getByRole('listitem').first()).toHaveAttribute('aria-current', 'step');
  const next = dialog(page).getByRole('button', { name: 'Make the brief' });
  await expect(next).toBeDisabled();
  await dialog(page).getByRole('textbox', { name: 'What should the flow do?' }).fill('too short');
  await expect(next).toBeDisabled();
  await describe(page);
  await expect(next).toBeEnabled();
  await dialog(page).getByRole('textbox', { name: 'What should the flow do?' }).fill('a'.repeat(4001));
  await expect(dialog(page).getByRole('alert')).toContainText('Use at most 4000 characters');
  await expect(next).toBeDisabled();
});

test('a csv file and a reference table: the brief has their names and no cell value, and it can be copied and downloaded', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await describe(page);
  await addCsv(page);
  // The columns are read from the header row; the label comes from the file name and can be edited.
  await expect(dialog(page).getByRole('textbox', { name: 'Name of the file in the flow' })).toHaveValue('Giờ công');
  await dialog(page).getByRole('textbox', { name: 'Name of the file in the flow' }).fill('Timesheet');
  // One column is left out.
  await dialog(page).getByRole('button', { name: 'Họ và tên', pressed: true }).click();
  await dialog(page).getByRole('checkbox', { name: /OT limits/ }).click();
  await dialog(page).getByRole('button', { name: 'Make the brief' }).click();

  await expect(briefBox(page)).toBeVisible();
  await expect(dialog(page).getByRole('listitem', { name: /Step 2 of 3/ })).toHaveAttribute('aria-current', 'step');
  const brief = await briefBox(page).inputValue();
  expect(brief).toContain('["Mã NV","Hours","He said \\"hi\\""]');
  expect(brief).not.toContain('Họ và tên');
  expect(brief).toContain('"Timesheet"');
  expect(brief).toContain('Table "OT limits"');
  expect(brief).toContain('["period","limit_hours"]');
  expect(brief.trimEnd().endsWith(REQUEST)).toBe(true);
  expect(brief).not.toContain(SENTINEL);
  expect(brief).toContain('"schemaVersion": 7');
  for (const type of ['input_file', 'lookup_join', 'column_list']) expect(brief).toContain(`### \`${type}\``);
  await expect(dialog(page).getByText(/^[\d,]+ characters$/)).toHaveText(`${Array.from(brief).length.toLocaleString('en-US')} characters`);
  const has = dialog(page).getByRole('region', { name: 'What is in it' });
  await expect(has).toContainText('Files: 1, with 3 column names');
  await expect(has).toContainText('Reference tables: 1');
  await expect(has).toContainText('No data rows');

  // Copy: the clipboard holds the brief, the button says "Copied" and goes back after two seconds.
  await dialog(page).getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(dialog(page).getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(brief);
  await expect(dialog(page).getByRole('button', { name: 'Copy', exact: true })).toBeVisible({ timeout: 4000 });

  // Download: a file called flow-brief.md with the same text.
  const [download] = await Promise.all([page.waitForEvent('download'), dialog(page).getByRole('button', { name: 'Download as file' }).click()]);
  expect(download.suggestedFilename()).toBe('flow-brief.md');
  expect(readFileSync((await download.path())!, 'utf8')).toBe(brief);
});

test('Back keeps what was typed; closing clears it, and nothing is stored in the browser or on a server', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET') requests.push(`${r.method()} ${r.url()}`); });
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create with AI' }).click();
  const stored = () => page.evaluate(() => JSON.stringify([Object.entries(localStorage).filter(([k]) => k !== 'dfw.seed'), Object.entries(sessionStorage)]));
  const before = await stored();
  await describe(page);
  await dialog(page).getByRole('button', { name: 'Make the brief' }).click();
  await expect(briefBox(page)).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Back' }).click();
  await expect(dialog(page).getByRole('textbox', { name: 'What should the flow do?' })).toHaveValue(REQUEST);
  expect(await stored()).toBe(before);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await page.getByRole('button', { name: 'Create with AI' }).click();
  await expect(dialog(page).getByRole('textbox', { name: 'What should the flow do?' })).toHaveValue('');
  expect(await stored()).toBe(before);
  expect(requests).toEqual([]);
});

test('the header row can be changed, and five files is the most', async ({ page }) => {
  await open(page);
  await describe(page);
  await dialog(page).locator('input[type=file]').setInputFiles({ name: 'notes.csv', mimeType: 'text/csv', buffer: Buffer.from('Title\nName,Hours\nAnn,9\n') });
  const card = dialog(page).getByRole('article', { name: 'notes.csv' });
  await expect(card.getByRole('button', { name: 'Title', pressed: true })).toBeVisible();
  await card.getByRole('textbox', { name: 'Header row' }).fill('2');
  await expect(card.getByRole('button', { name: 'Hours', pressed: true })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Title' })).toHaveCount(0);
  await card.getByRole('textbox', { name: 'Header row' }).fill('0');
  await expect(card.getByRole('alert')).toContainText('whole number from 1');
  await card.getByRole('textbox', { name: 'Header row' }).fill('1');
  await expect(card.getByRole('button', { name: 'Title', pressed: true })).toBeVisible();
  for (let i = 2; i <= 5; i++) await dialog(page).locator('input[type=file]').setInputFiles({ name: `f${i}.csv`, mimeType: 'text/csv', buffer: Buffer.from('A,B\n1,2\n') });
  await expect(dialog(page).getByRole('article')).toHaveCount(5);
  await expect(dialog(page).getByRole('button', { name: 'Add a file' })).toBeDisabled();
  await card.getByRole('button', { name: 'Remove notes.csv' }).click();
  await expect(dialog(page).getByRole('button', { name: 'Add a file' })).toBeEnabled();
});

test('a file that is not an xlsx or csv file is told, and the person can remove it', async ({ page }) => {
  await open(page);
  await dialog(page).locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(dialog(page).getByRole('alert')).toContainText('The file could not be read.');
  await dialog(page).getByRole('button', { name: 'Remove notes.txt' }).click();
  await expect(dialog(page).getByRole('alert')).toHaveCount(0);
  await expect(dialog(page).getByRole('article')).toHaveCount(0);
});
