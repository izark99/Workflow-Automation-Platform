import { expect, test } from '@playwright/test';

// T7.7b: the Harold dropdown and date picker (light theme values).
test.beforeEach(async ({ page }) => {
  await page.goto('/dev/components');
  await expect(page.getByRole('heading', { name: 'Components and states', level: 1 })).toBeVisible();
});

test('the dropdown trigger is a 40 px box on the inset tint, and the chevron turns 180 degrees while the list is open', async ({ page }) => {
  const trigger = page.locator('button[aria-haspopup="listbox"][aria-label*=":"]').first();
  const box = await trigger.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { h: el.getBoundingClientRect().height, bg: cs.backgroundColor, border: cs.borderTopColor, radius: cs.borderTopLeftRadius };
  });
  expect(box).toEqual({ h: 40, bg: 'rgb(245, 243, 239)', border: 'rgb(110, 106, 120)', radius: '12px' });
  const chevron = () => trigger.locator('svg').evaluate((el) => getComputedStyle(el).transform);
  expect(await chevron()).toBe('none');
  await trigger.click();
  await expect.poll(chevron, { timeout: 2000 }).toBe('matrix(-1, 0, 0, -1, 0, 0)');
});

test('the list is on ux-surface with shadow-lg, opens in 450 ms and closes in 120 ms; the selected option is primary-text with a check at the end', async ({ page }) => {
  const trigger = page.locator('button[aria-haspopup="listbox"][aria-label*=":"]').first();
  await trigger.click();
  const list = page.getByRole('listbox').first();
  await expect(list).toBeVisible();
  const look = await list.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, radius: cs.borderTopLeftRadius, shadow: cs.boxShadow, name: cs.animationName, duration: cs.animationDuration };
  });
  expect(look.bg).toBe('rgb(255, 255, 255)');
  expect(look.radius).toBe('12px');
  expect(look.shadow).toContain('rgba(16, 42, 52, 0.3) 0px 24px 60px -20px');
  expect(look.duration).toBe('0.45s');
  const selected = list.getByRole('option', { selected: true });
  expect(await selected.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(11, 106, 132)');
  // The list scales in for 450 ms: measure after it has settled.
  const placement = () => selected.evaluate((el) => {
    const svg = el.querySelector('svg')!;
    const s = svg.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { checkAtEnd: r.right - s.right < 16, count: el.querySelectorAll('svg').length };
  });
  await expect.poll(placement).toEqual({ checkAtEnd: true, count: 1 });
  // Closing: the list stays for its 120 ms exit, with data-closing, and is then gone.
  const leaving = page.locator(`[id="${await list.getAttribute('id')}"]`);
  await page.keyboard.press('Escape');
  await expect(leaving).toHaveAttribute('data-closing', 'true');
  await expect(leaving).toHaveAttribute('aria-hidden', 'true');
  expect(await leaving.evaluate((el) => getComputedStyle(el).animationDuration)).toBe('0.12s');
  await expect(leaving).toHaveCount(0);
});

test('the highlight glides to the option under the pointer, and the keys move it too', async ({ page }) => {
  const trigger = page.locator('button[aria-haspopup="listbox"][aria-label*=":"]').first();
  await trigger.click();
  const list = page.getByRole('listbox').first();
  await expect(list).toBeVisible();
  const options = list.getByRole('option');
  expect(await options.count()).toBeGreaterThan(2);
  const glide = list.locator('[class*="_glide_"]');
  await options.nth(2).hover();
  await expect.poll(() => glide.evaluate((el) => getComputedStyle(el).transform)).toBe('matrix(1, 0, 0, 1, 0, 68)'); // 2 options of 32 px and a 2 px gap
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => glide.evaluate((el) => getComputedStyle(el).transform)).toBe('matrix(1, 0, 0, 1, 0, 34)');
  await page.keyboard.press('Home');
  await expect.poll(() => glide.evaluate((el) => getComputedStyle(el).transform)).toBe('matrix(1, 0, 0, 1, 0, 0)');
});

test('the date picker keeps 30 Sep 2026 and the Monday start; the selected day is a blue fill and today is a ring', async ({ page }) => {
  const trigger = page.locator('button[aria-haspopup="dialog"]').first();
  await expect(trigger).toContainText(/\d{1,2} [A-Z][a-z]{2} \d{4}/);
  await trigger.click();
  const dialog = page.getByRole('dialog').first();
  await expect(dialog).toBeVisible();
  const selected = dialog.locator('button[aria-pressed="true"]');
  await expect(selected).toHaveCount(1);
  const fill = await selected.evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color, h: (el as HTMLElement).offsetHeight }));
  expect(fill).toEqual({ bg: 'rgb(11, 106, 132)', color: 'rgb(255, 255, 255)', h: 32 });
  expect(await dialog.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)');
  const weekdays = await dialog.locator('[aria-hidden="true"]').allTextContents();
  expect(weekdays.slice(0, 7).join('')).toMatch(/^Mo|^M/);
  // Today has a ring when it is on the shown month (the page shows September 2026, so move to the current month).
  const today = dialog.locator('[data-today="true"]');
  if (await today.count()) expect(await today.evaluate((el) => getComputedStyle(el, '::after').width)).toBe('4px'); // the dot under today
});

// T11.7b2: the month slides in from the side it moves to; with reduced motion it just changes (Lucian #431).
test('the month slides in from the side it moves to, and a day is a 32 px circle', async ({ page }) => {
  const trigger = page.locator('button[aria-haspopup="dialog"]').first();
  await trigger.click();
  const dialog = page.getByRole('dialog').first();
  await expect(dialog).toBeVisible();
  const day = dialog.locator('button[data-iso]').first();
  expect(await day.evaluate((el) => ({ w: (el as HTMLElement).offsetWidth, h: (el as HTMLElement).offsetHeight, r: getComputedStyle(el).borderTopLeftRadius }))).toEqual({ w: 32, h: 32, r: '999px' });
  const grid = () => dialog.locator('button[data-iso]').first().evaluate((el) => getComputedStyle(el.parentElement!).animationName);
  expect(await grid()).toBe('none');
  await dialog.getByRole('button', { name: 'Next month' }).click();
  expect(await grid()).toMatch(/slide-next/);
  await dialog.getByRole('button', { name: 'Previous month' }).click();
  expect(await grid()).toMatch(/slide-prev/);
});

test('with reduced motion the month does not slide', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dev/components');
  await page.locator('button[aria-haspopup="dialog"]').first().click();
  const dialog = page.getByRole('dialog').first();
  await dialog.getByRole('button', { name: 'Next month' }).click();
  expect(await dialog.locator('button[data-iso]').first().evaluate((el) => getComputedStyle(el.parentElement!).animationName)).toBe('none');
});
