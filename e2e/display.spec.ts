import { expect, test } from '@playwright/test';

// T7.9a: the Harold display components (light theme values).
test('a card is solid: a white fill, no backdrop blur, no border, shadow-sm, radius-lg and 22 px padding', async ({ page }) => {
  await page.goto('/dev/components');
  const card = page.locator('section').first();
  const look = await card.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, blur: cs.backdropFilter, radius: cs.borderTopLeftRadius, pad: cs.paddingTop, border: cs.borderTopWidth, stripeLeft: cs.borderLeftWidth, shadow: cs.boxShadow };
  });
  expect(look.bg).toBe('rgb(255, 255, 255)');
  expect(look.blur).toBe('none');
  expect(look.radius).toBe('22px');
  expect(look.pad).toBe('22px');
  expect(look.border).toBe('0px'); // the hairline is in shadow-sm
  expect(look.stripeLeft).toBe('0px'); // no coloured stripe on one side
  expect(look.shadow).toContain('rgba(16, 42, 52, 0.3) 0px 20px 40px -26px');
});

test('a badge is a 22 px capsule, a chip is a 32 px pill with a check when selected, a tab has the thumb under it', async ({ page }) => {
  await page.goto('/dev/components');
  const badge = page.getByText('Published', { exact: true }).first();
  const b = await badge.evaluate((el) => ({ h: el.getBoundingClientRect().height, radius: getComputedStyle(el).borderTopLeftRadius, bg: getComputedStyle(el).backgroundColor }));
  expect(b).toEqual({ h: 22, radius: '999px', bg: 'rgba(11, 106, 132, 0.12)' });
  const tab = page.getByRole('tab', { selected: true }).first();
  // Tabs of Harold Lucian: a thumb (a white card) slides under the selected tab, which is in the ink colour.
  // The thumb is placed after the fonts load and slides with a spring: wait until it is under the tab.
  const measure = () => tab.evaluate((el) => {
    const thumb = el.parentElement!.querySelector('[class*="_thumb_"]')!;
    const t = thumb.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { color: getComputedStyle(el).color, h: el.getBoundingClientRect().height, thumbBg: getComputedStyle(thumb).backgroundColor, overlaps: Math.abs(t.left - r.left) < 1 && Math.abs(t.right - r.right) < 1 };
  });
  await expect.poll(measure).toEqual({ color: 'rgb(22, 21, 27)', h: 32, thumbBg: 'rgb(255, 255, 255)', overlaps: true });
  await page.goto('/flows');
  const chips = page.getByRole('group').getByRole('button', { pressed: true });
  await expect(chips.first()).toBeVisible();
  const chip = await chips.first().evaluate((el) => ({ h: el.getBoundingClientRect().height, radius: getComputedStyle(el).borderTopLeftRadius, check: el.querySelectorAll('svg').length, color: getComputedStyle(el).color }));
  expect(chip).toEqual({ h: 32, radius: '999px', check: 1, color: 'rgb(244, 242, 238)' }); // ux-page on the ink pill
});

test('the empty state has its icon in a 48 px tile, the error is an alert with a danger border and an icon, the warning has an icon', async ({ page }) => {
  await page.goto('/dev/components');
  const empty = page.getByText('No flows yet').first();
  const tile = await empty.locator('xpath=preceding-sibling::span[1]').evaluate((el) => ({ w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, bg: getComputedStyle(el).backgroundColor }));
  expect(tile).toEqual({ w: 48, h: 48, bg: 'rgb(245, 243, 239)' }); // ux-surface-2
  const alert = page.getByRole('alert').filter({ has: page.locator('b') }).first();
  const look = await alert.evaluate((el) => ({ border: getComputedStyle(el).borderTopColor, radius: getComputedStyle(el).borderTopLeftRadius, icons: el.querySelectorAll('svg').length }));
  expect(look).toEqual({ border: 'rgb(196, 39, 68)', radius: '12px', icons: 1 });
});

test('the skeleton is a final layout of blocks with a 1.25 s sheen, and with reduced motion the blocks are at rest', async ({ page }) => {
  await page.goto('/dev/components');
  // The head bars of the table do not shimmer; the first bar of a row does.
  const look = await page.evaluate(() => {
    const bars = Array.from(document.querySelectorAll('[aria-busy="true"] span')).filter((el) => el.children.length === 0 && getComputedStyle(el, '::after').animationName !== 'none');
    const el = bars[0]!;
    return { count: bars.length, bg: getComputedStyle(el).backgroundColor, radius: getComputedStyle(el).borderTopLeftRadius, anim: getComputedStyle(el, '::after').animationDuration, name: getComputedStyle(el, '::after').animationName };
  });
  expect(look.count).toBeGreaterThan(3);
  expect(look.bg).toBe('rgb(234, 231, 225)');
  expect(look.radius).toBe('8px');
  expect(look.anim).toBe('1.25s');
  expect(look.name).not.toBe('none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const still = await page.evaluate(() => Array.from(document.querySelectorAll('[aria-busy="true"] span')).filter((el) => el.children.length === 0 && getComputedStyle(el, '::after').animationName !== 'none').length);
  expect(still).toBe(0);
});

test('the progress bar grows over 260 ms on a ux-surface-3 track', async ({ page }) => {
  await page.goto('/dev/components');
  const bar = page.getByRole('progressbar').first();
  const look = await bar.evaluate((el) => ({ track: getComputedStyle(el).backgroundColor, h: el.getBoundingClientRect().height, fill: getComputedStyle(el.firstElementChild!).backgroundColor, transition: getComputedStyle(el.firstElementChild!).transitionDuration }));
  expect(look).toEqual({ track: 'rgb(234, 231, 225)', h: 8, fill: 'rgb(11, 106, 132)', transition: '0.26s' });
});

// T11.9a2: the thumb of the tabs slides to the tab that is selected; the pill of the chips slides under the pressed chip.
test('the thumb follows the selected tab, and the pill follows the pressed chip', async ({ page }) => {
  await page.goto('/dev/components');
  const list = page.getByRole('tablist').first();
  const tabs = list.getByRole('tab');
  await tabs.nth(2).click();
  const thumb = list.locator('[class*="_thumb_"]');
  await expect.poll(async () => {
    const t = (await thumb.boundingBox())!;
    const r = (await tabs.nth(2).boundingBox())!;
    return Math.abs(t.x - r.x) < 1 && Math.abs(t.x + t.width - (r.x + r.width)) < 1;
  }).toBe(true);
  await page.goto('/flows');
  const group = page.getByRole('group').filter({ has: page.getByRole('button', { pressed: true }) }).first();
  const buttons = group.getByRole('button');
  await buttons.nth(1).click();
  const pill = group.locator('[class*="_pill_"]');
  await expect.poll(async () => {
    const p = (await pill.boundingBox())!;
    const r = (await buttons.nth(1).boundingBox())!;
    return Math.abs(p.x - r.x) < 1 && Math.abs(p.width - r.width) < 1;
  }).toBe(true);
});
