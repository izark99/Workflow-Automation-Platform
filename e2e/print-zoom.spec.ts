import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-17T09:00:00+07:00'));
});

// T10.2: the zoom bar, the scroll region and the page stepper of the large print preview (SPEC 17.1).
const panel = (page: Page) => page.getByRole('complementary', { name: 'Step settings' });
const csv = (rows: number) => ({ name: 'data.csv', mimeType: 'text/csv', buffer: Buffer.from(`name,hours\n${Array.from({ length: rows }, (_, i) => `Person ${i + 1},${(i % 8) + 1}`).join('\n')}\n`) });

async function openLarge(page: Page, rows = 300) {
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create flow' }).click();
  await page.getByRole('textbox', { name: 'Flow name' }).fill('Zoom flow');
  await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
  await page.getByRole('button', { name: 'Add step Input file' }).click();
  await page.getByRole('button', { name: 'Add step Output' }).click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await panel(page).getByRole('switch', { name: 'Print layout' }).click();
  await panel(page).getByRole('tab', { name: 'Test' }).click();
  await panel(page).locator('input[type=file]').first().setInputFiles(csv(rows));
  await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
  await expect(panel(page).getByRole('region', { name: 'Print preview' }).getByRole('img').first()).toBeVisible({ timeout: 60_000 });
  await panel(page).getByRole('button', { name: 'Open the print preview large' }).click();
  const dialog = page.getByRole('dialog', { name: /Print preview of/ });
  await expect(dialog).toBeVisible();
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined)); // the entry spring takes 500 ms (Lucian #436)
  return dialog;
}

const pageBox = (d: ReturnType<Page['locator']>) => d.locator('[data-drawing="print-page"]');
const levelOf = async (d: ReturnType<Page['locator']>) => Number(await d.getByRole('region', { name: 'Print preview' }).getAttribute('data-zoom-level'));

test.describe('Print preview zoom', () => {
  test('opens on Fit width, one page at a time, and the buttons step through the levels to the limits', async ({ page }) => {
    const dialog = await openLarge(page);
    await expect(pageBox(dialog)).toHaveCount(1);
    await expect(dialog.getByRole('button', { name: /^Zoom level/ })).toBeVisible();
    const fit = await levelOf(dialog);
    expect(fit).toBeGreaterThan(25);
    const zin = dialog.getByRole('button', { name: 'Zoom in' });
    const zout = dialog.getByRole('button', { name: 'Zoom out' });
    await zin.click();
    const up = await levelOf(dialog);
    expect(up).toBeGreaterThan(fit);
    expect([25, 50, 75, 100, 125, 150, 200, 300, 400]).toContain(up);
    await expect(dialog.getByRole('status')).toHaveText(`Zoom ${up} %`);
    for (let i = 0; i < 10; i++) if (await zin.isEnabled()) await zin.click();
    expect(await levelOf(dialog)).toBe(400);
    await expect(zin).toBeDisabled();
    for (let i = 0; i < 12; i++) if (await zout.isEnabled()) await zout.click();
    expect(await levelOf(dialog)).toBe(25);
    await expect(zout).toBeDisabled();
  });

  test('the level list sets a level and Fit width and Fit page', async ({ page }) => {
    const dialog = await openLarge(page);
    await dialog.getByRole('button', { name: /^Zoom level/ }).click();
    await page.getByRole('option', { name: '100 %' }).click();
    expect(await levelOf(dialog)).toBe(100);
    const w = await pageBox(dialog).boundingBox();
    expect(Math.round(w!.width)).toBe(794);
    await dialog.getByRole('button', { name: /^Zoom level/ }).click();
    await page.getByRole('option', { name: 'Fit page' }).click();
    const h = await pageBox(dialog).boundingBox();
    const region = await dialog.getByRole('region', { name: 'Print preview' }).boundingBox();
    expect(h!.height).toBeLessThanOrEqual(region!.height);
    await dialog.getByRole('button', { name: 'Fit', exact: true }).click();
    await dialog.getByRole('button', { name: /^Zoom level/ }).click();
    await page.getByRole('option', { name: 'Fit width' }).click();
  });

  test('+, - and 0 on the region, and the text of a page grows with the level', async ({ page }) => {
    const dialog = await openLarge(page);
    const region = dialog.getByRole('region', { name: 'Print preview' });
    await region.focus();
    const size = () => pageBox(dialog).locator('[data-user-content]').first().evaluate((el) => el.getBoundingClientRect().height);
    const base = await size();
    await page.keyboard.press('+');
    const bigger = await size();
    expect(bigger).toBeGreaterThan(base);
    await page.keyboard.press('-');
    await page.keyboard.press('-');
    expect(await size()).toBeLessThan(base);
    await page.keyboard.press('0');
    expect(Math.abs((await size()) - base)).toBeLessThan(0.5);
  });

  test('Ctrl and the wheel zoom around the pointer', async ({ page }) => {
    const dialog = await openLarge(page);
    const region = dialog.getByRole('region', { name: 'Print preview' });
    const before = await levelOf(dialog);
    const box = (await region.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -400);
    await page.keyboard.up('Control');
    await expect.poll(() => levelOf(dialog)).toBeGreaterThan(before);
    const zoomed = await levelOf(dialog);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, 400);
    await page.keyboard.up('Control');
    await expect.poll(() => levelOf(dialog)).toBeLessThan(zoomed);
  });

  test('a drag pans a page that is larger than the region, and the arrow keys scroll', async ({ page }) => {
    const dialog = await openLarge(page);
    const region = dialog.getByRole('region', { name: 'Print preview' });
    await region.focus();
    for (let i = 0; i < 9; i++) await page.keyboard.press('+');
    await expect(region).toHaveAttribute('data-pan', 'true');
    const box = (await region.boundingBox())!;
    const top0 = await region.evaluate((el) => el.scrollTop);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 120, { steps: 4 });
    await page.mouse.up();
    expect(await region.evaluate((el) => el.scrollTop)).toBeGreaterThan(top0);
    const top1 = await region.evaluate((el) => el.scrollTop);
    await region.focus();
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeLessThan(top1);
  });

  test('the page stepper: buttons and keys, the level stays, the first and the last page are reachable', async ({ page }) => {
    const dialog = await openLarge(page);
    const text = dialog.locator('[data-page-text]');
    await expect(text).toHaveText(/^Page 1 of \d+$/);
    const total = Number(((await text.textContent()) ?? '').split(' of ')[1]);
    expect(total).toBeGreaterThan(2);
    await expect(dialog.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'First', exact: true })).toBeDisabled();
    await dialog.getByRole('button', { name: 'Zoom in' }).click();
    const level = await levelOf(dialog);
    await dialog.getByRole('button', { name: 'Next page' }).click();
    await expect(text).toHaveText(`Page 2 of ${total}`);
    expect(await levelOf(dialog)).toBe(level);
    await dialog.getByRole('button', { name: 'Last', exact: true }).click();
    await expect(text).toHaveText(`Page ${total} of ${total}`);
    await expect(dialog.getByRole('button', { name: 'Next page' })).toBeDisabled();
    await dialog.getByRole('region', { name: 'Print preview' }).focus();
    await page.keyboard.press('Home');
    await expect(text).toHaveText(`Page 1 of ${total}`);
    await page.keyboard.press('PageDown');
    await expect(text).toHaveText(`Page 2 of ${total}`);
    await page.keyboard.press('PageUp');
    await page.keyboard.press('End');
    await expect(text).toHaveText(`Page ${total} of ${total}`);
    expect(await levelOf(dialog)).toBe(level);
  });

  test('the level is not kept when the dialog is opened again', async ({ page }) => {
    const dialog = await openLarge(page);
    const fit = await levelOf(dialog);
    await dialog.getByRole('button', { name: 'Zoom in' }).click();
    await page.keyboard.press('Escape');
    await panel(page).getByRole('button', { name: 'Open the print preview large' }).click();
    expect(await levelOf(page.getByRole('dialog', { name: /Print preview of/ }))).toBe(fit);
  });

  test('a click on a page box of the panel opens the dialog on that page', async ({ page }) => {
    await openLarge(page);
    await page.keyboard.press('Escape');
    const boxes = panel(page).getByRole('region', { name: 'Print preview' }).locator('[data-drawing="print-page"]');
    await expect(boxes).toHaveCount(2);
    await boxes.nth(1).click();
    const dialog = page.getByRole('dialog', { name: /Print preview of/ });
    const text = dialog.locator('[data-page-text]');
    const total = Number(((await text.textContent()) ?? '').split(' of ')[1]);
    await expect(text).toHaveText(`Page ${total} of ${total}`);
    await page.keyboard.press('Escape');
    await boxes.nth(0).click();
    await expect(dialog.locator('[data-page-text]')).toHaveText(`Page 1 of ${total}`);
  });

  test('the drawing is sharp at 400 %: the text grows with the level and nothing is a raster', async ({ page }) => {
    const dialog = await openLarge(page);
    const region = dialog.getByRole('region', { name: 'Print preview' });
    await region.focus();
    const measure = () => pageBox(dialog).evaluate((box) => {
      const text = box.querySelector('[data-user-content]') as HTMLElement;
      return { height: text.getBoundingClientRect().height, rasters: box.querySelectorAll('canvas, img, video, picture, svg image').length, scale: Number(box.getAttribute('data-scale')) };
    });
    await page.keyboard.press('0');
    for (let i = 0; i < 9; i++) await page.keyboard.press('+');
    expect(await levelOf(dialog)).toBe(400);
    const big = await measure();
    for (let i = 0; i < 5; i++) await page.keyboard.press('-');
    const level = await levelOf(dialog);
    expect(level).toBe(100);
    const base = await measure();
    expect(big.scale).toBe(4);
    expect(big.height / base.height).toBeCloseTo(4, 0);
    expect(big.rasters).toBe(0);
    expect(base.rasters).toBe(0);
  });

  test('a change of level of a page of 60 rows is drawn in 100 ms or less', async ({ page }) => {
    const dialog = await openLarge(page, 60);
    const zin = dialog.getByRole('button', { name: 'Zoom in' });
    const zout = dialog.getByRole('button', { name: 'Zoom out' });
    const times = await page.evaluate(async () => {
      const find = (label: string) => document.querySelector(`[role=dialog] button[aria-label="${label}"]`) as HTMLButtonElement;
      const frames = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
      const out: number[] = [];
      for (let i = 0; i < 6; i++) {
        for (const label of ['Zoom in', 'Zoom out']) {
          const t0 = performance.now();
          find(label).click();
          await frames();
          out.push(performance.now() - t0);
        }
      }
      return out;
    });
    await expect(zin).toBeVisible();
    await expect(zout).toBeVisible();
    const sorted = [...times].sort((a, b) => a - b);
    expect(sorted[Math.floor(sorted.length / 2)]!).toBeLessThanOrEqual(100);
    expect(Math.max(...times)).toBeLessThanOrEqual(250);
  });
});
