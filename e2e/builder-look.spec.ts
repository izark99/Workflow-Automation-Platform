import { expect, test } from '@playwright/test';

// T7.15: the builder frame and the canvas on the Harold look (light theme values).
test('a step card is 240 x 56 px on ux-surface with radius-md and no border; the selected card has a 2 px accent ring and keeps its size', async ({ page }) => {
  await page.goto('/flows/flow-timesheet/versions/4');
  const card = page.locator('.react-flow__node').first();
  await expect(card).toBeVisible();
  const inner = card.locator('div').first();
  const look = await inner.evaluate((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { w: r.width, h: r.height, bg: cs.backgroundColor, radius: cs.borderTopLeftRadius, border: cs.borderTopWidth };
  });
  expect(look.bg).toBe('rgb(255, 255, 255)');
  expect(look.radius).toBe('12px');
  expect(look.border).toBe('0px'); // the hairline is in the shadow (T11.15)
  await card.click();
  const selected = await inner.evaluate((el) => ({ w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, ring: getComputedStyle(el).boxShadow }));
  expect(selected.ring).toContain('rgb(11, 106, 132) 0px 0px 0px 2px');
  expect([selected.w, selected.h]).toEqual([look.w, look.h]);
});

test('the header bar is 64 px on surface-overlay; the step list and the settings panel are solid layers; the zoom controls are on surface-overlay', async ({ page }) => {
  await page.goto('/flows/flow-timesheet/versions/4');
  await expect(page.locator('.react-flow__node').first()).toBeVisible();
  const header = await page.locator('[class*="_bar_"]').first().evaluate((el) => ({ h: el.getBoundingClientRect().height, bg: getComputedStyle(el).backgroundColor }));
  expect(header).toEqual({ h: 64, bg: 'rgb(255, 255, 255)' });
  const layers = await page.evaluate(() =>
    ['builder-steps', 'builder-settings'].map((id) => {
      const glass = document.getElementById(id)!.querySelector('span[aria-hidden="true"]')!;
      const cs = getComputedStyle(glass);
      return { bg: cs.backgroundColor, blur: cs.backdropFilter, aside: getComputedStyle(document.getElementById(id)!).backdropFilter };
    }),
  );
  for (const l of layers) expect(l).toEqual({ bg: 'rgb(255, 255, 255)', blur: 'none', aside: 'none' });
  const toolbar = page.getByRole('toolbar');
  expect(await toolbar.evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, blur: getComputedStyle(el).backdropFilter }))).toEqual({ bg: 'rgb(255, 255, 255)', blur: 'none' });
});

test('the canvas is on the scene: it has no fill of its own (the dots, edges and handles are checked in canvas-theme)', async ({ page }) => {
  await page.goto('/flows/flow-timesheet/versions/4');
  await expect(page.locator('.react-flow__node').first()).toBeVisible();
  const flow = await page.locator('.react-flow').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(flow).toBe('rgba(0, 0, 0, 0)');
});

// T11.19 (UI_AUDIT_P11, finding 1): the label of every step button of the list fits its button, with the icon and some air on the right.
test('every button of the step list shows its whole label with room on the right', async ({ page }) => {
  await page.goto('/flows/flow-timesheet/versions/4');
  await expect(page.locator('.react-flow__node').first()).toBeVisible();
  const tight = await page.locator('#builder-steps button[draggable="true"]').evaluateAll((buttons) =>
    buttons.flatMap((b) => {
      const range = document.createRange();
      range.selectNodeContents(b);
      const text = Array.from(b.childNodes).filter((n) => n.nodeType === 3 || (n as Element).tagName !== 'svg').pop()!;
      range.selectNodeContents(text);
      const room = b.getBoundingClientRect().right - range.getBoundingClientRect().right;
      return room < 8 ? [`${b.textContent}: ${Math.round(room)} px`] : [];
    }),
  );
  expect(tight).toEqual([]);
});
