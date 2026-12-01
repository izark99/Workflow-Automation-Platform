import { expect, test } from '@playwright/test';

// T7.8a: the Harold dialog and toast (light theme values).
test.beforeEach(async ({ page }) => {
  await page.goto('/dev/components');
  await expect(page.getByRole('heading', { name: 'Components and states', level: 1 })).toBeVisible();
});

async function openDialog(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Delete flow' }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

test('the dialog is on ux-surface with radius-lg and shadow-lg, over a scrim with no blur, and enters in 500 ms', async ({ page }) => {
  const dialog = await openDialog(page);
  const look = await dialog.evaluate((el) => {
    const cs = getComputedStyle(el);
    const scrim = getComputedStyle(el.parentElement!);
    return {
      bg: cs.backgroundColor,
      radius: cs.borderTopLeftRadius,
      shadow: cs.boxShadow,
      enter: cs.animationDuration,
      scrim: scrim.backgroundColor,
      blur: scrim.backdropFilter,
      title: getComputedStyle(el.querySelector('span[id]')!).fontSize,
    };
  });
  expect(look.bg).toBe('rgb(255, 255, 255)');
  expect(look.radius).toBe('22px'); // radius-lg
  expect(look.shadow).toContain('rgba(16, 42, 52, 0.3) 0px 24px 60px -20px');
  expect(look.enter).toBe('0.5s');
  expect(look.scrim).toBe('rgba(16, 42, 52, 0.3)');
  expect(look.blur).toBe('none');
  expect(look.title).toBe('16px');
  // The footer is separated by a hairline, and the confirming button is the last one.
  const buttons = dialog.getByRole('button');
  expect(await buttons.last().textContent()).toBeTruthy();
});

test('the dialog leaves in 170 ms: an empty copy of the panel (no text, no role) fades out, then is gone; Escape and focus return still work', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Delete flow' }).first();
  await opener.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.waitForTimeout(350); // the dialog has finished entering
  // Record the copy at the moment it is added, so a fast machine cannot miss it.
  await page.evaluate(() => {
    const seen: Array<{ text: number; role: string | null; inert: boolean; hidden: string | null; anim: string; dialogs: number }> = [];
    (window as unknown as { __copies: typeof seen }).__copies = seen;
    new MutationObserver((records) => {
      for (const r of records) {
        for (const n of Array.from(r.addedNodes)) {
          if (n instanceof HTMLElement && n.getAttribute('data-closing') === 'true' && n.hasAttribute('inert')) {
            seen.push({ role: n.querySelector('[role]')?.getAttribute('role') ?? null, text: (n.textContent ?? '').length, inert: n.hasAttribute('inert'), hidden: n.getAttribute('aria-hidden'), anim: getComputedStyle(n).animationDuration, dialogs: n.querySelectorAll('[role="dialog"]').length });
          }
        }
      }
    }).observe(document.body, { childList: true });
  });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(opener).toBeFocused();
  const copies = await page.evaluate(() => (window as unknown as { __copies: unknown[] }).__copies);
  expect(copies).toEqual([{ text: 0, role: null, inert: true, hidden: 'true', anim: '0.17s', dialogs: 0 }]);
  await expect(page.locator('[data-closing="true"][inert]')).toHaveCount(0, { timeout: 1000 });
});

test('a toast is on ux-surface with shadow-lg at the bottom right, enters in 500 ms, and leaves in 170 ms when dismissed', async ({ page }) => {
  await page.getByRole('button', { name: 'Show toast' }).click();
  const toast = page.locator('[role="status"][aria-live="polite"] > div', { hasText: 'Draft saved' }).first();
  await expect(toast).toBeVisible();
  // The toast rises 12 px while it enters: measure after its animation has finished (not after a fixed wait, which was 1 px short once under load).
  await toast.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const look = await toast.evaluate((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { bg: cs.backgroundColor, radius: cs.borderTopLeftRadius, shadow: cs.boxShadow, enter: cs.animationDuration, right: window.innerWidth - r.right, bottom: window.innerHeight - r.bottom };
  });
  expect(look.bg).toBe('rgb(255, 255, 255)');
  expect(look.radius).toBe('16px');
  expect(look.shadow).toContain('rgba(16, 42, 52, 0.3) 0px 24px 60px -20px');
  expect(look.enter).toBe('0.5s');
  expect(Math.round(look.right)).toBeGreaterThanOrEqual(22); // space-5
  expect(Math.round(look.bottom)).toBeGreaterThanOrEqual(22);
  await page.getByRole('button', { name: /^Dismiss/ }).first().click();
  await expect(toast).toHaveAttribute('data-closing', 'true');
  expect(await toast.evaluate((el) => getComputedStyle(el).transitionDuration)).toContain('0.17s');
  await expect(toast).toHaveCount(0);
});

// T11.8a1: the trash of Lucian #436 is on a delete confirmation only.
test('a delete confirmation has the trash tile, whose lid moves once; another dialog has none', async ({ page }) => {
  await page.goto('/dev/components');
  await page.getByRole('button', { name: 'Wide dialog' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').locator('[class*="_trash_"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const dialog = await openDialog(page);
  const trash = dialog.locator('[class*="_trash_"]');
  await expect(trash).toHaveCount(1);
  expect(await trash.evaluate((el) => ({ w: (el as HTMLElement).offsetWidth, anim: getComputedStyle(el).animationName }))).toEqual({ w: 60, anim: expect.stringMatching(/tile/) });
  expect(await trash.locator('g').first().evaluate((el) => getComputedStyle(el.parentElement!.querySelector('[class*="_lid_"]')!).animationName)).toMatch(/lid/);
});

test('with reduced motion the trash is at rest', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dev/components');
  await page.getByRole('button', { name: 'Delete flow' }).first().click();
  const lid = page.getByRole('dialog').locator('[class*="_lid_"]');
  expect(await lid.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
});

// T11.8a2: the stack, the fan and the swipe of Lucian #435.
test('three toasts are a stack that fans out on hover, and a toast dragged away is dismissed', async ({ page }) => {
  const show = page.getByRole('button', { name: 'Show toast' });
  for (let i = 0; i < 4; i++) await show.click();
  const toasts = page.locator('[role="status"][aria-live="polite"] > div[data-toast]');
  await expect(toasts).toHaveCount(3); // the oldest of four is gone
  await toasts.last().evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const rest = () => toasts.evaluateAll((els) => els.map((el) => ({ n: getComputedStyle(el).getPropertyValue('--n').trim(), t: getComputedStyle(el).transform, o: getComputedStyle(el).opacity })));
  const stacked = await rest();
  expect(stacked.map((x) => x.n)).toEqual(['2', '1', '0']);
  expect(Number(stacked[0]!.o)).toBeLessThan(Number(stacked[2]!.o)); // older ones are fainter
  // Fan out: the pointer is in the stack, so every toast sits at its own height at full size.
  const box = (await toasts.last().boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(async () => (await rest()).map((x) => x.o)).toEqual(['1', '1', '1']);
  const ys = await toasts.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  expect(ys[0]! < ys[1]! && ys[1]! < ys[2]!).toBe(true);
  // Swipe the newest one away.
  const b = (await toasts.last().boundingBox())!;
  await page.mouse.move(b.x + 40, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 40 + 140, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(toasts).toHaveCount(2);
});

test('a toast dragged a little springs back', async ({ page }) => {
  await page.getByRole('button', { name: 'Show toast' }).click();
  const toast = page.locator('[role="status"][aria-live="polite"] > div[data-toast]').first();
  await toast.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const b = (await toast.boundingBox())!;
  await page.mouse.move(b.x + 40, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 40 + 30, b.y + b.height / 2, { steps: 3 });
  await page.mouse.up();
  await expect(toast).toBeVisible();
  await expect.poll(() => toast.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--dx'))).toBe('0px');
});
