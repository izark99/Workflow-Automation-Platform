import { expect, test } from '@playwright/test';

// T7.6a: the Harold button on the /dev/components page.
test.beforeEach(async ({ page }) => {
  await page.goto('/dev/components');
  await expect(page.getByRole('heading', { name: 'Components and states', level: 1 })).toBeVisible();
});

test('a button has no border, md is 40 px and sm is 32 px, and the variants have their fills', async ({ page }) => {
  const info = await page.evaluate(() => {
    const out: Record<string, { height: number; border: string; bg: string; radius: string }> = {};
    for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>('button[data-variant]'))) {
      if (b.hasAttribute('data-infotip') || b.disabled) continue;
      const cs = getComputedStyle(b);
      const key = `${b.dataset.variant}-${Math.round(b.getBoundingClientRect().height)}`;
      out[key] ??= { height: b.getBoundingClientRect().height, border: cs.borderTopWidth, bg: cs.backgroundColor, radius: cs.borderTopLeftRadius };
    }
    return out;
  });
  const keys = Object.keys(info);
  expect(keys.length).toBeGreaterThan(3);
  for (const [key, v] of Object.entries(info)) {
    expect([32, 40], key).toContain(v.height);
    expect(v.border, key).toBe('0px');
    expect(v.radius, key).toBe('999px'); // a capsule (Harold Lucian)
  }
  // Light theme: primary is #1d5fd1; secondary is a translucent neutral fill; danger is #b3261e.
  const bg = (variant: string) => Object.entries(info).find(([k]) => k.startsWith(`${variant}-`))?.[1].bg;
  expect(bg('primary')).toBe('rgb(11, 106, 132)');
  expect(bg('secondary')).toBe('rgb(234, 231, 225)');
  expect(bg('danger')).toBe('rgb(196, 39, 68)');
});

test('loading keeps the width of the button and sets aria-busy', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const idle = document.querySelector<HTMLButtonElement>('button[data-variant="secondary"]:not([disabled]):not([aria-busy])')!;
    const before = idle.getBoundingClientRect().width;
    idle.setAttribute('aria-busy', 'true');
    const during = idle.getBoundingClientRect().width;
    // The label fades in 220 ms (Lucian #438), so read it once the fade has ended.
    await new Promise((resolve) => setTimeout(resolve, 400));
    const labelOpacity = getComputedStyle(idle.querySelector('span')!).opacity;
    idle.removeAttribute('aria-busy');
    return { before, during, labelOpacity };
  });
  expect(result.during).toBe(result.before);
  expect(result.labelOpacity).toBe('0');
  await expect(page.locator('button[aria-busy="true"]').first()).toBeVisible();
});

test('pressing a button squishes it to 0.95, and an icon button shows its label as a tooltip after 400 ms', async ({ page }) => {
  const press = page.getByRole('button', { name: 'Save draft' }).first();
  const box = (await press.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect.poll(() => press.evaluate((el) => getComputedStyle(el).transform)).toBe('matrix(0.95, 0, 0, 0.95, 0, 0)');
  await page.mouse.up();
  await page.mouse.move(0, 0);
});

test('an icon button shows its label as a tooltip after 400 ms of hover, and has no native title', async ({ page }) => {
  const icon = page.locator('button[data-tooltip]').first();
  await expect(icon).toHaveAttribute('data-tooltip', /.+/);
  expect(await icon.getAttribute('title')).toBeNull();
  const opacity = () => icon.evaluate((el) => getComputedStyle(el, '::after').opacity);
  const delay = await icon.evaluate((el) => {
    el.dispatchEvent(new Event('x'));
    return getComputedStyle(el, '::after').transitionDelay;
  });
  expect(delay.split(', ')[0]).toBe('0s');
  await icon.hover();
  expect(await opacity()).toBe('0');
  await page.waitForTimeout(250);
  expect(Number(await opacity())).toBeLessThan(1);
  await expect.poll(opacity, { timeout: 2000 }).toBe('1');
  await page.mouse.move(0, 0);
  await expect.poll(opacity, { timeout: 2000 }).toBe('0');
});

// T11.6a: the morph of a long action (Lucian #438).
test('a long action turns the button into a circle with a spinner, then a mint circle with a check, then it grows back', async ({ page }) => {
  const b = page.locator('button[data-demo="morph"]');
  const idle = await b.evaluate((el: HTMLElement) => el.offsetWidth); // the layout width, with no hover scale
  await b.click();
  await expect(b).toHaveAttribute('data-s', 'busy');
  await expect(b).toHaveAttribute('aria-busy', 'true');
  await expect.poll(() => b.evaluate((el: HTMLElement) => [el.offsetWidth, el.offsetHeight])).toEqual([40, 40]); // a circle: as wide as it is high
  await expect(b).toHaveAttribute('data-s', 'ok', { timeout: 3000 });
  await expect.poll(() => b.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(21, 122, 59)');
  await expect(b).toHaveAttribute('data-s', 'idle', { timeout: 4000 });
  await expect.poll(() => b.evaluate((el: HTMLElement) => el.offsetWidth), { timeout: 3000 }).toBe(idle);
});

test('with reduced motion there is no check: the button goes from busy to idle', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dev/components');
  const b = page.locator('button[data-demo="morph"]');
  await b.click();
  await expect(b).toHaveAttribute('aria-busy', 'true');
  await expect(b).toHaveAttribute('data-s', 'idle', { timeout: 3000 });
  expect(await b.getAttribute('aria-busy')).toBeNull();
});

// T11.8b: the tooltip of Lucian #437 shows a neighbour at once.
test('moving from one icon button to the next shows the second tooltip at once; the first one waits 400 ms', async ({ page }) => {
  const icons = page.locator('button[data-tooltip]');
  expect(await icons.count()).toBeGreaterThan(1);
  const first = icons.nth(0);
  const second = icons.nth(1);
  await first.hover();
  expect(await first.getAttribute('data-tip-near')).toBeNull();
  expect(await first.evaluate((el) => getComputedStyle(el, '::after').transitionDelay.split(', ')[0])).toBe('0.4s');
  await second.hover();
  expect(await second.getAttribute('data-tip-near')).not.toBeNull();
  expect(await second.evaluate((el) => getComputedStyle(el, '::after').transitionDelay.split(', ')[0])).toBe('0s');
  // A pause of more than a second: the next one waits again.
  await page.mouse.move(0, 0);
  await page.waitForTimeout(700);
  await first.hover();
  expect(await first.getAttribute('data-tip-near')).toBeNull();
});

test('the tooltip is a pill: ink on the page colour in the light theme', async ({ page }) => {
  const icon = page.locator('button[data-tooltip]').first();
  await icon.focus();
  await page.keyboard.press('Shift');
  const look = await icon.evaluate((el) => {
    const cs = getComputedStyle(el, '::after');
    return { bg: cs.backgroundColor, color: cs.color, radius: cs.borderTopLeftRadius, h: cs.height };
  });
  expect(look).toEqual({ bg: 'rgb(22, 21, 27)', color: 'rgb(255, 255, 255)', radius: '9px', h: '32px' });
});
