import { expect, test } from '@playwright/test';

// T7.7a: the Harold fields, checkbox and switch (light theme, so the values are those of the light tokens).
test('a text field is a 40 px box on the inset tint with a border-strong outline, and focus draws a 1 px primary ring', async ({ page }) => {
  await page.goto('/dev/components');
  const input = page.getByRole('textbox', { name: 'New column name' });
  const control = input.locator('..');
  const idle = await control.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { height: el.getBoundingClientRect().height, border: cs.borderTopWidth, color: cs.borderTopColor, bg: cs.backgroundColor, radius: cs.borderTopLeftRadius };
  });
  expect(idle).toEqual({ height: 40, border: '1px', color: 'rgb(110, 106, 120)', bg: 'rgb(245, 243, 239)', radius: '12px' });
  await input.focus();
  await expect.poll(() => control.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe('rgb(11, 106, 132)');
  expect(await control.evaluate((el) => getComputedStyle(el).boxShadow)).toContain('rgb(11, 106, 132) 0px 0px 0px 1px');
  expect(await input.evaluate((el) => getComputedStyle(el).fontSize)).toBe('15px');
});

test('an error has an icon, the words and aria-invalid, and the box turns danger', async ({ page }) => {
  await page.goto('/dev/components');
  const name = page.getByRole('textbox', { name: 'Flow name' });
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  const alert = page.getByRole('alert').filter({ has: page.locator('svg') });
  await expect(alert.first()).toBeVisible();
  expect(await name.locator('..').evaluate((el) => getComputedStyle(el).borderTopColor)).toBe('rgb(196, 39, 68)');
});

test('a checkbox is an 18 px box with a 1.5 px border-strong outline, filled primary when checked; disabled is 40 % opacity', async ({ page }) => {
  await page.goto('/dev/components');
  const boxes = page.getByRole('checkbox');
  const first = boxes.first();
  const style = () => first.locator('span').first().evaluate((el) => {
    const cs = getComputedStyle(el);
    return { w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height, border: cs.borderTopWidth, color: cs.borderTopColor, bg: cs.backgroundColor };
  });
  const before = await style();
  const checkedBefore = (await first.getAttribute('aria-checked')) === 'true';
  expect(before.w).toBe(18);
  expect(before.h).toBe(18);
  // 1.5 px is drawn as 1 px at a device pixel ratio of 1.
  expect(['1px', '1.5px']).toContain(before.border);
  await first.click();
  await page.mouse.move(0, 0); // off the box: a hovered box has the darker outline
  // The colours change over 200 ms: wait for the transitions to end instead of a fixed time (a loaded machine drew the box part
  // of the way, "rgba(16, 31, 56, 0.57)", in a full run of the gates).
  await first.evaluate((el) => Promise.all(Array.from(el.querySelectorAll('span')).flatMap((s) => s.getAnimations().map((a) => a.finished))).then(() => undefined));
  await page.waitForTimeout(50);
  const after = await style();
  const filled = checkedBefore ? before : after;
  const empty = checkedBefore ? after : before;
  expect(filled.bg).toBe('rgb(11, 106, 132)');
  expect(empty.color).toBe('rgb(110, 106, 120)');
  const disabled = boxes.filter({ hasText: 'Not available' });
  expect(await disabled.evaluate((el) => getComputedStyle(el).opacity)).toBe('0.4');
});

test('a switch is a 40 x 24 px track that moves its thumb 16 px', async ({ page }) => {
  await page.goto('/dev/components');
  const sw = page.getByRole('switch');
  const box = (await sw.boundingBox())!;
  expect([box.width, box.height]).toEqual([40, 24]);
  const thumb = () => sw.evaluate((el) => getComputedStyle(el, '::after').transform);
  const state = await sw.getAttribute('aria-checked');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', state === 'true' ? 'false' : 'true');
  await expect.poll(thumb).toBe(state === 'true' ? 'none' : 'matrix(1, 0, 0, 1, 16, 0)');
  await sw.focus();
  await page.keyboard.press('Space');
  await expect(sw).toHaveAttribute('aria-checked', state ?? 'false');
});

// T11.7a1: the field of Harold Lucian (#434) shakes once on an error and shows a check when it was corrected.
test('an error shakes the box once and the message slides in; correcting the value shows a mint check until the field is left', async ({ page }) => {
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Settings' }).click();
  const hours = page.getByRole('textbox', { name: 'Hours without activity' });
  const box = hours.locator('..');
  await hours.fill('0');
  const look = await box.evaluate((el) => {
    const cs = getComputedStyle(el);
    const msg = document.querySelector('[role="alert"]')!;
    return { animation: cs.animationName, duration: cs.animationDuration, message: getComputedStyle(msg).animationName };
  });
  expect(look.animation).toMatch(/shake/);
  expect(look.duration).toBe('0.45s');
  expect(look.message).toMatch(/slide-in/);
  await expect(box.locator('[class*="_check_"]')).toHaveCount(0);
  await hours.fill('5');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(box).toHaveAttribute('data-ok', 'true');
  await expect(box.locator('[class*="_check_"]')).toBeVisible();
  await expect.poll(() => box.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe('rgb(21, 122, 59)'); // after the 300 ms colour transition
  await hours.blur();
  await expect(box).not.toHaveAttribute('data-ok', 'true');
});

test('with reduced motion the box does not shake', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/admin');
  await page.getByRole('tab', { name: 'Settings' }).click();
  const hours = page.getByRole('textbox', { name: 'Hours without activity' });
  await hours.fill('0');
  expect(await hours.locator('..').evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
});

// T11.7a2: the checkbox bounces as its check draws, and the thumb of a switch stretches while it is pressed (Lucian #433).
test('a checked box bounces once and draws its check; the thumb of a switch stretches while it is pressed', async ({ page }) => {
  await page.goto('/dev/components');
  const box = page.getByRole('checkbox').first();
  if ((await box.getAttribute('aria-checked')) === 'true') {
    // A box that is checked when the page opens does not bounce.
    expect(await box.locator('span').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    await box.click();
  }
  await box.click();
  await expect(box).toHaveAttribute('aria-checked', 'true');
  const look = await box.locator('span').first().evaluate((el) => ({ animation: getComputedStyle(el).animationName, duration: getComputedStyle(el).animationDuration, dash: getComputedStyle(el.querySelector('path')!).strokeDasharray }));
  expect(look.animation).toMatch(/bounce/);
  expect(look.duration).toBe('0.5s');
  expect(look.dash).not.toBe('none');
  const sw = page.getByRole('switch');
  const b = (await sw.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await expect.poll(() => sw.evaluate((el) => getComputedStyle(el, '::after').width)).toBe('25px');
  await page.mouse.up();
  await expect.poll(() => sw.evaluate((el) => getComputedStyle(el, '::after').width)).toBe('18px');
});
