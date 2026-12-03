import { expect, test } from '@playwright/test';
import { BUTTON_MIN_WIDTH } from './rules';

// SPEC 19.3: each minimum is at least the natural width of "Xoá" (with the padding of its size). The natural width is measured on the
// route /dev/components in Vietnamese with the minimum taken off, so the test fails if a padding or a font change makes "Xoá" wider.
for (const [height, size] of [[40, 'md'], [32, 'sm']] as const) {
  test(`minimum width at ${height} px is at least the natural width of "Xoá"`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('dfw.locale', 'vi'));
    await page.goto('/dev/components');
    await page.waitForLoadState('networkidle');
    const natural = await page.evaluate(([, sz]) => {
      const row = document.querySelector('[data-testid="short-labels"]')!;
      const b = [...row.querySelectorAll<HTMLElement>('button')].find((x) => x.textContent?.trim() === 'Xoá' && x.getAttribute('data-size') === sz)!;
      const prev = b.style.minWidth;
      b.style.minWidth = '0';
      const w = b.offsetWidth;
      b.style.minWidth = prev;
      return { w, h: b.offsetHeight, min: b.offsetWidth };
    }, [height, size] as const);
    console.log(`Xoá at ${height}px: natural ${natural.w} px, with the minimum ${natural.min} px`);
    expect(natural.h).toBe(height);
    expect(BUTTON_MIN_WIDTH[height]).toBeGreaterThanOrEqual(natural.w);
    expect(natural.min).toBeGreaterThanOrEqual(BUTTON_MIN_WIDTH[height]!);
  });
}
