import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { percentile } from '../scripts/lib/canvas-perf';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-11T09:00:00+07:00'));
});

// T15.10: move and resize an object of the layout editor with the pointer (SPEC 22.1 item 4, 22.2).
const panel = (page: Page) => page.getByRole('complementary', { name: 'Step settings' });
const MOVES = 60;
// The budget of the editor: the median gap between two frames while an object is held, over MOVES moves (SPEC 22.8 G3). The flow canvas keeps its own.
const MEDIAN_BUDGET_MS = 25;

async function openWithLine(page: Page) {
  await page.goto('/flows');
  await page.getByRole('button', { name: 'Create flow' }).click();
  await page.getByRole('textbox', { name: 'Flow name' }).fill('Drag flow');
  await page.getByRole('textbox', { name: 'Flow name' }).press('Enter');
  await page.getByRole('button', { name: 'Add step Input file' }).click();
  await page.getByRole('button', { name: 'Add step Output' }).click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await panel(page).getByRole('switch', { name: 'Print layout' }).click();
  await panel(page).getByRole('button', { name: 'Add line' }).click();
  await panel(page).getByRole('textbox', { name: 'Header line 1' }).fill('Monthly report');
  await panel(page).getByRole('button', { name: 'Edit layout' }).click();
  const dialog = page.getByRole('dialog', { name: /Edit layout/ });
  await expect(dialog).toBeVisible();
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined));
  return dialog;
}

const box = async (l: Locator) => (await l.first().boundingBox())!;
const nameOf = (dialog: Locator, id: string) => dialog.locator(`[data-object-id="${id}"]`);

/** The height of one row on the screen: the text box is on row 1 and the table header on row 3. */
async function rowPx(dialog: Locator) {
  const t = await box(dialog.locator('[data-drawing] [data-object="header-1"]'));
  const h = await box(dialog.locator('[data-drawing] [data-object="table"]'));
  return (h.y - t.y) / 2;
}

async function dragBy(page: Page, from: { x: number; y: number }, dx: number, dy: number, steps = 12) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + (dx * i) / steps, from.y + (dy * i) / steps);
  await page.mouse.up();
}

test.describe('Print layout editor: drag and resize', () => {
  test('a text box moves by whole rows and selects itself', async ({ page }) => {
    const dialog = await openWithLine(page);
    const text = await box(dialog.locator('[data-drawing] [data-object="header-1"]'));
    const step = await rowPx(dialog);
    await dragBy(page, { x: text.x + 20, y: text.y + text.height / 2 }, 0, step);
    await expect(nameOf(dialog, 'header-1')).toContainText('row 2');
    await expect(nameOf(dialog, 'header-1').getByRole('button')).toHaveAttribute('aria-pressed', 'true');
  });

  test('a drop on the table row goes to the nearest free place, the same every time', async ({ page }) => {
    const dialog = await openWithLine(page);
    const text = await box(dialog.locator('[data-drawing] [data-object="header-1"]'));
    const step = await rowPx(dialog);
    await dragBy(page, { x: text.x + 20, y: text.y + text.height / 2 }, 0, 2 * step);
    await expect(nameOf(dialog, 'header-1')).not.toContainText('row 3');
    await expect(nameOf(dialog, 'header-1')).toContainText('row 4');
  });

  test('the east handle makes the text box one column narrower', async ({ page }) => {
    const dialog = await openWithLine(page);
    await dialog.getByRole('button', { name: /^Text box, columns A to C/ }).click();
    const handle = await box(dialog.locator('[data-handle="e"]'));
    const second = await box(dialog.locator('[data-drawing] [data-object="table"]').nth(1));
    await dragBy(page, { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }, second.x + second.width / 2 - (handle.x + handle.width / 2), 0);
    await expect(nameOf(dialog, 'header-1')).toContainText('columns A to B');
  });

  test('guides show while an object is held and go when it is released', async ({ page }) => {
    const dialog = await openWithLine(page);
    const text = await box(dialog.locator('[data-drawing] [data-object="header-1"]'));
    const step = await rowPx(dialog);
    await page.mouse.move(text.x + 20, text.y + text.height / 2);
    await page.mouse.down();
    await page.mouse.move(text.x + 20, text.y + text.height / 2 + step, { steps: 4 });
    await expect(dialog.locator('[data-guide]').first()).toBeVisible();
    await page.mouse.up();
    await expect(dialog.locator('[data-guide]')).toHaveCount(0);
  });

  test('the table moves up and down only', async ({ page }) => {
    const dialog = await openWithLine(page);
    const header = await box(dialog.locator('[data-drawing] [data-object="table"]'));
    const step = await rowPx(dialog);
    await dragBy(page, { x: header.x + 10, y: header.y + header.height / 2 }, header.width / 2, 2 * step);
    // A sideways move changes nothing: the columns stay A to C. The rows follow the pointer.
    await expect(nameOf(dialog, 'table')).toContainText(/columns A to C, row [4-9]/);
  });

  test(`an object held for ${MOVES} moves keeps the frame time of the editor`, async ({ page }) => {
    const dialog = await openWithLine(page);
    const text = await box(dialog.locator('[data-drawing] [data-object="header-1"]'));
    const step = await rowPx(dialog);
    await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; __run: boolean };
      w.__frames = [];
      w.__run = true;
      const tick = (t: number): void => {
        if (!w.__run) return;
        w.__frames.push(t);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const from = { x: text.x + 20, y: text.y + text.height / 2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= MOVES; i++) await page.mouse.move(from.x + (i % 2 === 0 ? 40 : 0) + i, from.y + (Math.sin(i / 4) * step) + (i % 10) * 2);
    await page.mouse.up();
    const frames = await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; __run: boolean };
      w.__run = false;
      return w.__frames;
    });
    const gaps = frames.slice(1).map((t, i) => t - frames[i]!);
    const median = percentile(gaps, 50);
    console.log(`editor drag: ${gaps.length} frames, median ${median.toFixed(1)} ms, p95 ${percentile(gaps, 95).toFixed(1)} ms`);
    expect(median).toBeLessThanOrEqual(MEDIAN_BUDGET_MS);
  });
});

test.describe('Print layout editor: a full page (T15.19)', () => {
  test('40 objects: the drag keeps the frame budget and the editor does not load ExcelJS', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    const dialog = await openWithLine(page);
    const item = dialog.getByRole('button', { name: /^Text box/ }).first();
    await item.focus();
    await page.keyboard.press('Enter');
    for (let i = 0; i < 37; i++) await page.keyboard.press('Control+d');
    // The table, the page numbers, the first text box and 37 copies are 40 objects.
    await expect(dialog.getByRole('complementary', { name: 'Objects on the page' }).getByRole('button', { name: /^Text box/ })).toHaveCount(38);
    const moving = dialog.locator('[data-drawing] [data-object="header-1"]');
    const text = await box(moving);
    await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; __run: boolean };
      w.__frames = [];
      w.__run = true;
      const tick = (t: number): void => {
        if (!w.__run) return;
        w.__frames.push(t);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const from = { x: text.x + 20, y: text.y + text.height / 2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= MOVES; i++) await page.mouse.move(from.x + (i % 2 === 0 ? 40 : 0) + i, from.y + (i % 12) * 3);
    await page.mouse.up();
    const frames = await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; __run: boolean };
      w.__run = false;
      return w.__frames;
    });
    const gaps = frames.slice(1).map((t, i) => t - frames[i]!);
    const median = percentile(gaps, 50);
    console.log(`editor drag, 40 objects: ${gaps.length} frames, median ${median.toFixed(1)} ms, p95 ${percentile(gaps, 95).toFixed(1)} ms`);
    expect(median).toBeLessThanOrEqual(MEDIAN_BUDGET_MS);
    expect(requests.filter((u) => /exceljs/i.test(u))).toEqual([]);
  });
});

test.describe('Print layout editor: the keyboard', () => {
  test('select, move, resize, edit and delete without the pointer, with an announcement for each change', async ({ page }) => {
    const dialog = await openWithLine(page);
    const live = dialog.locator('[data-announce]');
    const item = dialog.getByRole('button', { name: /^Text box, columns A to C, row 1/ });
    await item.focus();
    await page.keyboard.press('Enter');
    await expect(item).toHaveAttribute('aria-pressed', 'true');
    await expect(live).toContainText('selected');
    // Enter again on the selected text box edits its text; Escape leaves the edit and keeps the focus in the popup.
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('textbox', { name: 'Text' }).first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await item.focus();
    await page.keyboard.press('ArrowDown');
    await expect(live).toHaveText(/Text box moved to columns A to C, row 2/);
    await expect(dialog.getByRole('button', { name: /^Text box, columns A to C, row 2/ })).toBeVisible();
    await page.keyboard.press('Alt+ArrowLeft');
    await expect(live).toHaveText(/Text box resized to columns A to B, rows 2 to 2/);
    await page.keyboard.press('Shift+ArrowDown');
    await expect(dialog.getByRole('button', { name: /^Text box, columns A to B, row 12/ })).toBeVisible();
    await page.keyboard.press('Control+z');
    await expect(live).toHaveText(/Undone/);
    await expect(dialog.getByRole('button', { name: /^Text box, columns A to B, row 2/ })).toBeVisible();
    await page.keyboard.press('Delete');
    await expect(live).toHaveText(/Text box deleted/);
    await expect(dialog.getByRole('button', { name: /^Text box/ })).toHaveCount(0);
  });

  test('every action of the popup is reachable by Tab', async ({ page }) => {
    const dialog = await openWithLine(page);
    const names = new Set<string>();
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      const label = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        return el ? (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40) : '';
      });
      names.add(label);
    }
    for (const must of ['Text', 'Signatures', 'Page numbers', 'Show grid', 'Show all pages', 'Zoom in', 'Cancel']) expect([...names].some((n) => n === must || n.startsWith(must)), must).toBe(true);
    await expect(dialog).toBeVisible();
  });
});
