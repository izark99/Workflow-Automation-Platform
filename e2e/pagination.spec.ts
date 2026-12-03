import { expect, test } from '@playwright/test';

// T11.9a4: the pagination of Lucian #449 and the breadcrumb link of Lucian #415.
test('the pagination has arrows and numbered pages, and the pill slides to the current page', async ({ page }) => {
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Texts' }).click();
  const nav = page.getByRole('navigation').filter({ has: page.getByRole('button', { name: 'Next' }) });
  await expect(nav).toBeVisible();
  const previous = nav.getByRole('button', { name: 'Previous' });
  const next = nav.getByRole('button', { name: 'Next' });
  await expect(previous).toBeDisabled();
  const current = nav.locator('[aria-current="page"]');
  await expect(current).toHaveText('1');
  const pill = nav.locator('[class*="_pill_"]');
  const aligned = async () => {
    const p = (await pill.boundingBox())!;
    const c = (await current.boundingBox())!;
    return Math.abs(p.x - c.x) < 1 && Math.abs(p.width - c.width) < 1;
  };
  await expect.poll(aligned).toBe(true);
  expect(await nav.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)');
  await next.click();
  await expect(current).toHaveText('2');
  await expect(previous).toBeEnabled();
  await expect.poll(aligned).toBe(true);
  // A number goes to its page.
  await nav.getByRole('button', { name: '3', exact: true }).click();
  await expect(current).toHaveText('3');
  await expect.poll(aligned).toBe(true);
  expect(await pill.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0.55s');
});

test('a breadcrumb link is a 24 px text link that takes a pill on hover', async ({ page }) => {
  await page.goto('/flows/flow-timesheet/versions');
  const crumb = page.locator('header a').first();
  await expect(crumb).toBeVisible();
  expect(await crumb.evaluate((el) => ({ h: el.getBoundingClientRect().height, color: getComputedStyle(el).color }))).toEqual({ h: 24, color: 'rgb(110, 106, 120)' });
  await crumb.hover();
  await expect.poll(() => crumb.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(245, 243, 239)');
});
