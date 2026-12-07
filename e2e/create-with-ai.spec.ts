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

// Step 3, SPEC 20.7 points 4 to 6: the answer of the AI is checked, then created as a draft; nothing leaves the browser.
const ANSWER_FLOW = {
  schemaVersion: 7,
  name: 'Long days',
  nodes: [
    { id: 'timesheet', type: 'input_file', label: 'Timesheet', settings: { key: 'Timesheet', headerRow: 1 } },
    { id: 'long_days', type: 'filter', label: 'Hours over 8', settings: { condition: '[Hours] > 8' } },
    { id: 'result', type: 'output', label: 'Long days', settings: { file: 'Result', format: 'xlsx', sheet: 'Long days' } },
  ],
  edges: [
    { source: 'timesheet', target: 'long_days', targetHandle: 'in' },
    { source: 'long_days', sourceHandle: 'match', target: 'result', targetHandle: 'in1' },
  ],
};
const answerBox = (page: Page) => dialog(page).getByRole('textbox', { name: 'The answer of the AI' });
const header = (page: Page) => page.getByRole('banner');

/** Fails the test on any request that is not a GET of a static file of the app (no body, same origin). */
function watchRequests(page: Page): () => string[] {
  const seen: string[] = [];
  page.on('request', (r) => seen.push(`${r.method()} ${r.url()}${r.postData() ? ' (with a body)' : ''}`));
  return () => {
    const origin = new URL(page.url()).origin;
    return seen.filter((s) => !s.startsWith('GET ') || !s.slice(4).startsWith(origin) || s.includes('(with a body)'));
  };
}

async function toStep3(page: Page) {
  await open(page);
  await describe(page);
  await dialog(page).getByRole('button', { name: 'Make the brief' }).click();
  await dialog(page).getByRole('button', { name: 'I have the answer' }).click();
  await expect(answerBox(page)).toBeVisible();
  await expect(dialog(page).getByRole('listitem', { name: /Step 3 of 3/ })).toHaveAttribute('aria-current', 'step');
  await expect(dialog(page).getByRole('button', { name: 'Check the answer' })).toBeDisabled();
}

test('an answer with an introduction and a fenced block is checked, created as a draft, built and run', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const outside = watchRequests(page);
  await page.clock.setFixedTime(new Date('2026-11-17T09:00:00+07:00'));
  // The whole journey is under the watcher, including the step where the cells of a file enter the browser (the context file),
  // the reference table, Copy and Download of the brief.
  await open(page);
  await describe(page);
  await addCsv(page);
  await dialog(page).getByRole('checkbox', { name: /OT limits/ }).click();
  await dialog(page).getByRole('button', { name: 'Make the brief' }).click();
  expect(await briefBox(page).inputValue()).not.toContain(SENTINEL);
  await dialog(page).getByRole('button', { name: 'Copy', exact: true }).click();
  await expect(dialog(page).getByRole('button', { name: 'Copied' })).toBeVisible();
  const [brief] = await Promise.all([page.waitForEvent('download'), dialog(page).getByRole('button', { name: 'Download as file' }).click()]);
  expect(brief.suggestedFilename()).toBe('flow-brief.md');
  await dialog(page).getByRole('button', { name: 'I have the answer' }).click();
  await expect(answerBox(page)).toBeVisible();
  const fenced = `Here is the flow you asked for:\n\n\`\`\`json\n${JSON.stringify(ANSWER_FLOW, null, 2)}\n\`\`\`\n\nCheck the column names.`;
  await answerBox(page).fill(fenced);
  await dialog(page).getByRole('button', { name: 'Check the answer' }).click();
  await expect(dialog(page).getByRole('status')).toContainText('The answer is a valid flow.');
  await expect(dialog(page)).toContainText('Input file × 1, Filter × 1, Output × 1');
  await expect(dialog(page)).toContainText('Test tab');
  await expect(dialog(page).getByRole('textbox', { name: 'Flow name' })).toHaveValue('Long days');
  await dialog(page).getByRole('button', { name: 'Create draft flow' }).click();
  await expect(page).toHaveURL(/\/flows\/[^/]+\/versions\/1$/);
  await expect(header(page).getByText('Draft', { exact: true })).toBeVisible();
  await expect(page.locator('.react-flow__node')).toHaveCount(3);

  await header(page).getByRole('button', { name: 'Publish' }).click();
  await page.getByRole('dialog', { name: 'Publish v1?' }).getByRole('button', { name: 'Publish' }).click();
  await expect(header(page).getByRole('link', { name: 'Run' })).toBeVisible();
  await header(page).getByRole('link', { name: 'Run' }).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'ts.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
  await expect(page.getByText('Ready', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Run flow$|^Run again$/ }).click();
  await expect(page.getByRole('heading', { name: 'Result: run finished' })).toBeVisible({ timeout: 60_000 });
  expect(outside()).toEqual([]);
});

test('a plain json answer is checked too, and a wrong answer lists errors with step names, copies them, is corrected and created', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const outside = watchRequests(page);
  await toStep3(page);
  const bad = { ...ANSWER_FLOW, nodes: ANSWER_FLOW.nodes.map((n) => (n.id === 'long_days' ? { ...n, settings: { condition: '[Hours] >' } } : n)) };
  await answerBox(page).fill(JSON.stringify(bad));
  await dialog(page).getByRole('button', { name: 'Check the answer' }).click();
  await expect(dialog(page).getByRole('alert')).toContainText('This answer cannot be used yet.');
  await expect(dialog(page).getByRole('alert')).toContainText('Hours over 8');
  await expect(dialog(page).getByRole('button', { name: 'Create draft flow' })).toBeDisabled();

  await dialog(page).getByRole('button', { name: 'Copy the errors for the AI' }).click();
  await expect(dialog(page).getByRole('button', { name: 'Copied' })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('Hours over 8');
  expect(copied).not.toContain(SENTINEL);

  // Changing the text drops the old check; the corrected answer is checked and created.
  await answerBox(page).fill(JSON.stringify(ANSWER_FLOW));
  await expect(dialog(page).getByRole('alert')).toHaveCount(0);
  await dialog(page).getByRole('button', { name: 'Check the answer' }).click();
  await expect(dialog(page).getByRole('status')).toContainText('The answer is a valid flow.');
  await dialog(page).getByRole('button', { name: 'Create draft flow' }).click();
  await expect(page).toHaveURL(/\/flows\/[^/]+\/versions\/1$/);
  expect(outside()).toEqual([]);
});

test('a file with the answer can be chosen, and a wrong answer saves no flow', async ({ page }) => {
  const outside = watchRequests(page);
  await page.goto('/flows');
  await page.locator('tbody tr').first().waitFor();
  const rows = await page.locator('tbody tr').count();
  await toStep3(page);
  await dialog(page).locator('input[type=file]').setInputFiles({ name: 'answer.md', mimeType: 'text/markdown', buffer: Buffer.from(`Sure.\n\n\`\`\`json\n${JSON.stringify({ ...ANSWER_FLOW, nodes: [] })}\n\`\`\``) });
  await expect(dialog(page).getByRole('alert')).toContainText('This answer cannot be used yet.');
  await dialog(page).getByRole('button', { name: 'Back' }).click();
  await dialog(page).getByRole('button', { name: 'Back' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(page).toHaveURL(/\/flows$/);
  await expect(page.locator('tbody tr')).toHaveCount(rows); // a wrong answer saved no flow
  expect(outside()).toEqual([]);
});

test('the two entry buttons sit together at the right of the header, and the answer buttons do not touch', async ({ page }) => {
  await page.goto('/flows');
  const ai = await page.getByRole('button', { name: 'Create with AI' }).boundingBox();
  const imp = await page.getByRole('button', { name: 'Import flow' }).boundingBox();
  expect(imp!.x - (ai!.x + ai!.width)).toBeLessThanOrEqual(16);
  await toStep3(page);
  const choose = await dialog(page).getByRole('button', { name: 'Choose a file with the answer' }).boundingBox();
  const check = await dialog(page).getByRole('button', { name: 'Check the answer' }).boundingBox();
  expect(check!.x - (choose!.x + choose!.width)).toBeGreaterThanOrEqual(8);
  await answerBox(page).fill('not a flow');
  await dialog(page).getByRole('button', { name: 'Check the answer' }).click();
  const copy = await dialog(page).getByRole('button', { name: 'Copy the errors for the AI' }).boundingBox();
  const errors = await dialog(page).getByRole('alert').boundingBox();
  expect(copy!.y).toBeLessThan(errors!.y);
});
