import { expect, test } from '@playwright/test';

// T11.17: with prefers-reduced-motion each ported element of Harold Lucian is at its final state at once: no transition or
// animation runs anywhere, and an element that opens (toast, dialog, open date picker) is fully visible without waiting.
test.use({ reducedMotion: 'reduce' });

test('/dev/components: no transition and no animation runs when the user prefers reduced motion', async ({ page }) => {
  await page.goto('/dev/components');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const moving = await page.evaluate(() => {
    const bad = new Set<string>();
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      for (const pseudo of [null, '::before', '::after'] as const) {
        const s = getComputedStyle(el, pseudo);
        const t = Math.max(...s.transitionDuration.split(',').map((x) => parseFloat(x) * (x.trim().endsWith('ms') ? 1 : 1000)), 0);
        const a = s.animationName !== 'none' && parseFloat(s.animationDuration) > 0;
        if (t > 0 || a) bad.add(`${el.tagName.toLowerCase()}${pseudo ?? ''}.${typeof el.className === 'string' ? el.className.split(' ')[0] : ''}`);
      }
    }
    return Array.from(bad);
  });
  expect(moving).toEqual([]);
});

test('/dev/components: a toast and a dialog are at their final state at once', async ({ page }) => {
  await page.goto('/dev/components');
  await page.getByRole('button', { name: 'Show toast' }).click();
  const toast = page.getByRole('status').filter({ hasText: 'Draft saved' });
  await expect(toast).toBeVisible();
  const toastStyle = await toast.evaluate((el) => ({ opacity: getComputedStyle(el).opacity, transform: getComputedStyle(el).transform }));
  expect(toastStyle.opacity).toBe('1');
  expect(['none', 'matrix(1, 0, 0, 1, 0, 0)']).toContain(toastStyle.transform);
  await page.getByRole('button', { name: /wide dialog|Wide dialog/i }).first().click();
  const dialog = page.getByRole('dialog', { name: /./ }).last();
  await expect(dialog).toBeVisible();
  const d = await dialog.evaluate((el) => ({ opacity: getComputedStyle(el).opacity, transform: getComputedStyle(el).transform }));
  expect(d.opacity).toBe('1');
  expect(['none', 'matrix(1, 0, 0, 1, 0, 0)']).toContain(d.transform);
});
