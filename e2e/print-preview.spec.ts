import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { planPrint } from '../src/engine/output/print/plan';
import { defaultPrintSettings } from '../src/engine/output/print/settings';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-17T09:00:00+07:00'));
});

// T9.7: the print preview on the Test tab of an Output step (SPEC 16.1 item 8, DESIGN "Print layout").
const panel = (page: Page) => page.getByRole('complementary', { name: 'Step settings' });
const csv = (rows: number) => ({ name: 'data.csv', mimeType: 'text/csv', buffer: Buffer.from(`name,hours\n${Array.from({ length: rows }, (_, i) => `Person ${i + 1},${(i % 8) + 1}`).join('\n')}\n`) });
const preview = (page: Page) => panel(page).getByRole('region', { name: 'Print preview' });

async function setup(page: Page, rows: number, withLayout = true) {
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create flow' }).click();
  await page.getByRole('textbox', { name: 'Flow name' }).fill('Print preview flow');
  await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
  await page.getByRole('button', { name: 'Add step Input file' }).click();
  await page.getByRole('button', { name: 'Add step Output' }).click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  if (withLayout) {
    await panel(page).getByRole('switch', { name: 'Print layout' }).click();
    await panel(page).getByRole('group', { name: 'Print layout' }).getByRole('button', { name: 'Add line' }).click();
    await panel(page).getByRole('textbox', { name: 'Header line 1' }).fill('HOURS {month_year}');
    await panel(page).getByRole('group', { name: 'Print layout' }).getByRole('button', { name: 'Add signer' }).click();
    await panel(page).getByRole('textbox', { name: 'Signer title 1' }).fill('Prepared by');
  }
  await panel(page).getByRole('tab', { name: 'Test' }).click();
  await panel(page).locator('input[type=file]').first().setInputFiles(csv(rows));
}

test.describe('Print preview', () => {
  // T15.17: a layout from the editor is drawn from the plan of the canvas, with the rows of the run.
  test('a layout from the editor is drawn from its canvas: the text box, the table rows and the page numbers', async ({ page }) => {
    await setup(page, 5);
    await panel(page).getByRole('tab', { name: 'Configure' }).click();
    await panel(page).getByRole('button', { name: 'Edit layout' }).click();
    const dialog = page.getByRole('dialog', { name: /Edit layout/ });
    await expect(dialog).toBeVisible();
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined));
    await dialog.getByRole('group', { name: 'Layout tools' }).getByRole('button', { name: 'Text', exact: true }).click();
    await dialog.getByRole('button', { name: 'Apply' }).click();
    await expect(dialog).toBeHidden();
    await panel(page).getByRole('tab', { name: 'Test' }).click();
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    await expect(preview(page).locator('[data-canvas-preview]')).toBeVisible({ timeout: 30_000 });
    const box = preview(page).getByRole('img');
    await expect(box).toHaveCount(1);
    await expect(box).toContainText('Person 5');
    await expect(box).toContainText('Page 1/1');
    await expect(preview(page)).toContainText('The report is 1 page.');
  });

  test('is not on the Test tab of an Output step without a layout, nor with the layout off', async ({ page }) => {
    await setup(page, 5, false);
    await expect(preview(page)).toHaveCount(0);
  });

  test('the page is white with black text in the dark theme too', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await setup(page, 5);
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    const box = preview(page).getByRole('img').first();
    await expect(box).toBeVisible({ timeout: 30_000 });
    const colours = await box.evaluate((el) => {
      const text = el.querySelector('[data-user-content]') as HTMLElement;
      return { paper: getComputedStyle(el).backgroundColor, ink: getComputedStyle(text).color };
    });
    expect(colours).toEqual({ paper: 'rgb(255, 255, 255)', ink: 'rgb(0, 0, 0)' });
  });

  test('before the rows are loaded it says to preview them', async ({ page }) => {
    await setup(page, 5);
    await expect(preview(page)).toContainText('Preview the rows to see the pages of the report here');
    await expect(preview(page).getByRole('img')).toHaveCount(0);
  });

  test('a short table is one page: the header line with its tokens, the table, the signer, "Page 1/1" and the note that these are the pages of the file', async ({ page }) => {
    await setup(page, 5);
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    const box = preview(page).getByRole('img');
    await expect(box).toHaveCount(1, { timeout: 30_000 });
    // The two columns are narrow, so the header line is wrapped into the lines that the file has: "HOURS" and the month on the next one.
    await expect(box).toContainText('HOURS');
    await expect(box).toContainText('11/2026');
    await expect(box).toContainText('Person 5');
    await expect(box).toContainText('Prepared by');
    await expect(box).toContainText('Page 1/1');
    await expect(preview(page)).toContainText('The report is 1 page.');
    await expect(preview(page)).toContainText('These are the pages of the file');
  });

  test('a long table shows the first page and the last page side by side, with the page numbers of the plan', async ({ page }) => {
    await setup(page, 300);
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    const boxes = preview(page).getByRole('img');
    await expect(boxes).toHaveCount(2, { timeout: 60_000 });
    await expect(boxes.nth(0)).toContainText('HOURS');
    await expect(boxes.nth(0)).toContainText('Person 1');
    await expect(boxes.nth(0)).not.toContainText('Prepared by');
    await expect(boxes.nth(1)).toContainText('Person 300');
    await expect(boxes.nth(1)).toContainText('Prepared by');
    const label = await boxes.nth(1).getAttribute('aria-label');
    const total = Number(/of (\d+)/.exec(label ?? '')?.[1]);
    expect(total).toBeGreaterThan(1);
    await expect(boxes.nth(1)).toContainText(`Page ${total}/${total}`);
    await expect(preview(page)).toContainText(`The report has ${total} pages.`);
    await expect(preview(page)).not.toContainText('Approximate');
    // The two boxes have the paper's ratio (A4 portrait: about 0.7) and sit on one row.
    const a = await boxes.nth(0).boundingBox();
    const b = await boxes.nth(1).boundingBox();
    expect(a!.width / a!.height).toBeCloseTo(0.7, 0);
    expect(Math.abs(a!.y - b!.y)).toBeLessThan(2);
  });

  test('a landscape layout draws wider pages', async ({ page }) => {
    await setup(page, 5);
    await panel(page).getByRole('tab', { name: 'Configure' }).click();
    await panel(page).getByRole('button', { name: /^Orientation/ }).click();
    await page.getByRole('option', { name: 'Landscape', exact: true }).click();
    await panel(page).getByRole('tab', { name: 'Test' }).click();
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    const box = preview(page).getByRole('img');
    await expect(box).toHaveCount(1, { timeout: 30_000 });
    const r = await box.boundingBox();
    expect(r!.width / r!.height).toBeGreaterThan(1);
  });

  test('"Open the print preview large" opens the wide dialog with the same pages, and Escape closes it and returns the focus', async ({ page }) => {
    await setup(page, 300);
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    await expect(preview(page).getByRole('img')).toHaveCount(2, { timeout: 60_000 });
    const open = preview(page).getByRole('button', { name: 'Open the print preview large' });
    await open.click();
    const dialog = page.getByRole('dialog', { name: /Print preview of/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('img')).toHaveCount(1);
    const small = await preview(page).getByRole('img').first().boundingBox();
    const large = await dialog.getByRole('img').first().boundingBox();
    expect(large!.width).toBeGreaterThan(small!.width * 1.5);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(open).toBeFocused();
  });

  test('page numbers off: the pages have no footer', async ({ page }) => {
    await setup(page, 5);
    await panel(page).getByRole('tab', { name: 'Configure' }).click();
    await panel(page).getByRole('switch', { name: 'Page numbers' }).click();
    await panel(page).getByRole('tab', { name: 'Test' }).click();
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    const box = preview(page).getByRole('img');
    await expect(box).toHaveCount(1, { timeout: 30_000 });
    await expect(box).not.toContainText('Page 1/1');
  });

  test('is above the table of rows, so a person does not scroll past 100 rows to find it (UI audit P9, finding 1)', async ({ page }) => {
    await setup(page, 300);
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    await expect(preview(page).getByRole('img')).toHaveCount(2, { timeout: 60_000 });
    const table = panel(page).getByRole('table', { name: 'Preview rows' });
    await expect(table).toBeVisible();
    const a = await preview(page).boundingBox();
    const b = await table.boundingBox();
    expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y);
  });

  test('the remove buttons of the print group are 40 px high, like their fields (UI audit P9, finding 2)', async ({ page }) => {
    await setup(page, 5);
    await panel(page).getByRole('tab', { name: 'Configure' }).click();
    // A field is a 40 px control (its input is 38 px inside the border); the remove button is the same 40 px, not 32.
    const remove = await panel(page).getByRole('button', { name: 'Remove header line 1' }).boundingBox();
    expect(Math.round(remove!.height)).toBe(40);
  });

  test('draws the pages of the plan: the rows on each page, the last page and its number are the ones that the file has', async ({ page }) => {
    await setup(page, 300);
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    const boxes = preview(page).getByRole('img');
    await expect(boxes).toHaveCount(2, { timeout: 60_000 });
    // The same plan, computed from the same table and the same layout as the form made.
    const rows = Array.from({ length: 300 }, (_, i) => [`Person ${i + 1}`, (i % 8) + 1]);
    const plan = planPrint({
      columns: [{ name: 'name', type: 'text' }, { name: 'hours', type: 'number' }],
      rows,
      numberLikeText: [],
      print: { ...defaultPrintSettings(), header: [{ text: 'HOURS 11/2026', align: 'center', bold: true, size: 'large' }], dateLine: '', signers: [{ title: 'Prepared by', line: '(Ký, ghi rõ họ tên)', name: '' }] },
    });
    const first = plan.pages[0]!;
    const last = plan.pages.at(-1)!;
    expect(plan.pages.length).toBeGreaterThan(2);
    const text = async (n: number): Promise<string> => ((await boxes.nth(n).textContent()) ?? '').replace(/\s+/g, '');
    const a = await text(0);
    expect(a).toContain(`Person${first.to}`);
    expect(a).not.toContain(`Person${first.to + 1}${(first.to + 1) % 8 + 1}`);
    expect(a).toContain(`Page1/${plan.pages.length}`);
    expect(a).not.toContain('Preparedby');
    const b = await text(1);
    expect(b).toContain(`Person${last.from + 1}`);
    expect(b).toContain('Person300');
    expect(b).toContain(`Page${plan.pages.length}/${plan.pages.length}`);
    expect(b).toContain('Preparedby');
    await expect(boxes.nth(1)).toHaveAttribute('aria-label', `Page ${plan.pages.length} of ${plan.pages.length}`);
  });

  test('a report of 20,000 rows is laid out and drawn within the budget; 20,001 rows are refused with the message of the run', async ({ page }) => {
    test.setTimeout(240_000);
    await setup(page, 20_000);
    const started = Date.now();
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    await expect(preview(page).getByRole('img').first()).toBeVisible({ timeout: 120_000 });
    expect(Date.now() - started).toBeLessThan(120_000);
    await expect(preview(page)).toContainText(/The report has \d+ pages\./);
    await panel(page).getByRole('tab', { name: 'Test' }).click();
    await panel(page).locator('input[type=file]').first().setInputFiles(csv(20_001));
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    await expect(preview(page)).toContainText('a print layout is for reports of up to 20,000 rows', { timeout: 120_000 });
    await expect(preview(page).getByRole('img')).toHaveCount(0);
  });
});
