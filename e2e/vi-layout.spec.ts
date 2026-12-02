import { expect, test } from '@playwright/test';

// T11.19 (UI_AUDIT_P11, finding 5): with Vietnamese text nothing in the sidebar, the page header or the builder step list is cut off.
test.use({ viewport: { width: 1280, height: 800 } });

for (const path of ['/flows', '/reference-tables', '/admin', '/flows/flow-timesheet/versions/4']) {
  test(`Vietnamese text is not cut off on ${path}`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('dfw.locale', 'vi'));
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).or(page.locator('.react-flow__node').first()).first()).toBeVisible();
    const cut = await page.evaluate(() => {
      const out: string[] = [];
      for (const el of Array.from(document.querySelectorAll('nav a, nav button, aside button, header button, h1, [role="tab"]'))) {
        const r = el.getBoundingClientRect();
        if (r.width === 0) continue;
        const s = getComputedStyle(el);
        if (s.overflow === 'hidden' && el.scrollWidth > el.clientWidth + 1 && !el.getAttribute('title')) out.push(`${el.tagName} "${(el.textContent ?? '').trim().slice(0, 30)}" ${el.scrollWidth} > ${el.clientWidth}`);
      }
      return out;
    });
    expect(cut).toEqual([]);
  });
}
