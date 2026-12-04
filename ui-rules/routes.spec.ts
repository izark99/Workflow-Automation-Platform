import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import { ROUTES } from './routes';
import { COMMON_RULES, headerPosition, settleAnimations, sidebarWidth } from './rules';

// Speed (D166). By default the rules of a route share one page: it is loaded once and each rule is still its own test, with the same title
// and the same rule code as before. A rule that changes the page (it moves the focus and adds a probe) runs last, so that no rule sees what
// another left behind. UI_RULES_ISOLATED=1 loads the route again for every rule, as before; it is the reference for comparing results.
const ISOLATED = process.env.UI_RULES_ISOLATED === '1';
const KNOWN_RULES = [
  'button heights', 'button minimum width', 'no visible hint paragraphs', 'forbidden elements', 'one primary', 'no horizontal scroll', 'table rows',
  'row buttons are named', 'danger buttons are 8 px from their neighbours', 'keyboard focus ring', 'accessibility (axe)', 'no backdrop blur', 'no gradient',
  'no card with a stripe on one side', 'font sizes from the type table',
];
const ruleNames = Object.keys(COMMON_RULES);
if (ruleNames.length !== KNOWN_RULES.length || ruleNames.some((n) => !KNOWN_RULES.includes(n))) {
  throw new Error('COMMON_RULES changed. Decide if the new rule changes the page (focus, DOM, scroll); if it does it must run last in the shared page (ui-rules/routes.spec.ts), then add it to KNOWN_RULES.');
}
// Read-only rules first, the axe rule next, and the keyboard rule last: it tabs through the page, which opens tooltips and adds a probe.
const SHARED_ORDER = [...ruleNames.filter((n) => n !== 'keyboard focus ring' && n !== 'accessibility (axe)'), 'accessibility (axe)', 'keyboard focus ring'];

// The dark project must really run in the dark theme: otherwise a green run would prove nothing.
test('the app runs in the theme of the project, and the page colours differ between themes', async ({ page }, testInfo) => {
  const wanted = testInfo.project.use.colorScheme ?? 'light';
  await page.goto('/flows');
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe(wanted);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  // The page of Harold Lucian, ux-page (T11.3b).
  expect(bg).toBe(wanted === 'dark' ? 'rgb(7, 8, 13)' : 'rgb(244, 242, 238)');
});

for (const route of ROUTES) {
  test.describe(`route ${route.name ?? route.path}`, () => {
    let shared: Page | undefined;
    let sharedContext: BrowserContext | undefined;
    if (!ISOLATED) {
      test.beforeAll(async ({ browser }, testInfo) => {
        const use = testInfo.project.use;
        // A context made by hand does not take the options of the project: pass them on.
        sharedContext = await browser.newContext({ baseURL: use.baseURL, viewport: use.viewport ?? undefined, colorScheme: use.colorScheme });
        shared = await sharedContext.newPage();
        await route.before?.(shared);
        await shared.goto(route.path);
        await shared.waitForLoadState('networkidle');
        await route.prepare?.(shared);
        await settleAnimations(shared);
      });
      test.afterAll(async () => {
        await sharedContext?.close();
      });
    }
    for (const name of ISOLATED ? ruleNames : SHARED_ORDER) {
      const rule = COMMON_RULES[name]!;
      if (ISOLATED) {
        test(name, async ({ page }) => {
          await route.before?.(page);
          await page.goto(route.path);
          await page.waitForLoadState('networkidle');
          await route.prepare?.(page);
          await settleAnimations(page);
          expect(await rule(page)).toEqual([]);
        });
      } else {
        test(name, async () => {
          expect(await rule(shared!)).toEqual([]);
        });
      }
    }
    if (route.skeleton) {
      test('skeleton with aria-busy during a delayed load, same row heights as the table', async ({ page }) => {
        await route.before?.(page);
        await page.addInitScript(() => localStorage.setItem('dfw.loadDelayMs', '1500'));
        await page.goto(route.path);
        const busy = page.locator('[role="status"][aria-busy="true"]');
        await expect(busy).toBeVisible({ timeout: 1400 });
        const sk = await page.evaluate(() => {
          const box = document.querySelector('[role="status"][aria-busy="true"]')!;
          const parts = Array.from(box.children).map((c) => c.getBoundingClientRect().height);
          return { head: parts[0], rows: parts.slice(1) };
        });
        await page.locator('tbody tr').first().waitFor({ timeout: 10_000 });
        const real = await page.evaluate(() => ({
          head: document.querySelector('thead')!.getBoundingClientRect().height,
          row: document.querySelector('tbody tr')!.getBoundingClientRect().height,
        }));
        expect(sk.head).toBe(real.head);
        for (const h of sk.rows) expect(h).toBe(real.row);
      });
    }
    if (route.skeleton || route.busy) {
      test('the skeleton does not move with reduced motion', async ({ page }) => {
        await route.before?.(page);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.addInitScript(() => localStorage.setItem('dfw.loadDelayMs', '1500'));
        await page.goto(route.path);
        await page.locator('[role="status"][aria-busy="true"]').waitFor({ timeout: 1400 });
        const moving = await page.evaluate(() => [...document.querySelectorAll('[role="status"][aria-busy="true"] span')].filter((e) => getComputedStyle(e).animationName !== 'none').length);
        expect(moving).toBe(0);
      });
      test('no skeleton for a load that is faster than 300 ms', async ({ page }) => {
        await route.before?.(page);
        // The delay applies to each store call and a screen makes up to six, so 25 ms keeps the whole load well below the 300 ms
        // after which the skeleton may appear: it must never be drawn, so nothing flashes.
        await page.addInitScript(() => {
          localStorage.setItem('dfw.loadDelayMs', '25');
          (window as unknown as { __skeleton: number }).__skeleton = 0;
          new MutationObserver(() => {
            if (document.querySelector('[role="status"][aria-busy="true"]')) (window as unknown as { __skeleton: number }).__skeleton++;
          }).observe(document, { childList: true, subtree: true, attributes: true });
        });
        await page.goto(route.path);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(500);
        expect(await page.evaluate(() => (window as unknown as { __skeleton: number }).__skeleton)).toBe(0);
      });
    }
    if (route.sidebar && route.nav !== false) {
      test(route.railSidebar ? 'sidebar is 64 px wide' : 'sidebar is 240 px wide', async ({ page }) => {
        await route.before?.(page);
        await page.goto(route.path);
        await page.waitForLoadState('networkidle');
        expect(await sidebarWidth(page, route.railSidebar ? 64 : 240)).toEqual([]);
      });
    }
    if (route.sidebar) {
      test('title and first block position', async ({ page }) => {
        await route.before?.(page);
        await page.goto(route.path);
        await page.waitForLoadState('networkidle');
        expect(await headerPosition(page)).toEqual([]);
      });
    }
  });
}
