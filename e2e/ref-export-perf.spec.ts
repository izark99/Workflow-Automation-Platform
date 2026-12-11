import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { seedSnapshot } from '../src/store/seed';

// Phase 14, T14.7 (D188): exporting a table of 50,000 rows must not freeze the page: no task of the main thread above 200 ms during the export.
const BUDGET_MS = 200;
const ROWS = 50_000;

async function seedBig(page: Page) {
  const s = seedSnapshot();
  s.refTables.push({
    id: 'ref-huge',
    name: 'Huge list',
    description: 'Fifty thousand rows.',
    versions: [
      {
        versionNo: 1,
        validFrom: '2026-01-01',
        validTo: null,
        status: 'published',
        columns: [{ name: 'code', type: 'text' }, { name: 'hours', type: 'number' }, { name: 'since', type: 'date' }, { name: 'paid', type: 'boolean' }, { name: 'note', type: 'text' }],
        rows: Array.from({ length: ROWS }, (_, i) => [`code ${i}`, i / 8, `2026-0${(i % 9) + 1}-1${i % 9}`, i % 2 === 0, i % 3 === 0 ? null : `note, "${i}"`]),
      },
    ],
  });
  await page.addInitScript((j) => localStorage.setItem('dfw.seed', j), JSON.stringify(s));
}

/** The longest task of the main thread that the page reports between `start` and `stop`. */
async function longestTask(page: Page, work: () => Promise<void>): Promise<number> {
  await page.evaluate(() => {
    const w = window as unknown as { __long: number[] };
    w.__long = [];
    new PerformanceObserver((list) => list.getEntries().forEach((e) => w.__long.push(e.duration))).observe({ type: 'longtask', buffered: false });
  });
  await work();
  await page.waitForTimeout(500); // the observer reports a little after the task ends
  const tasks = await page.evaluate(() => (window as unknown as { __long: number[] }).__long);
  return Math.max(0, ...tasks);
}

for (const [item, kind] of [['Version as xlsx', 'xlsx'], ['Version as csv', 'csv'], ['Whole table (.reftable.json)', 'table file']] as const) {
  test(`the export of 50,000 rows as ${kind} keeps every main-thread task under ${BUDGET_MS} ms`, async ({ page }) => {
    await seedBig(page);
    await page.goto('/reference-tables?table=ref-huge&v=1');
    await expect(page.getByRole('heading', { name: 'Huge list', level: 2 })).toBeVisible();
    await page.waitForTimeout(500);
    const longest = await longestTask(page, async () => {
      const [file] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), (async () => { await page.getByRole('button', { name: 'Export this table' }).click(); await page.getByRole('option', { name: item, exact: true }).click(); })()]);
      expect(file.suggestedFilename()).toContain('Huge list');
    });
    test.info().annotations.push({ type: 'longest task', description: `${Math.round(longest)} ms` });
    console.log(`MEASURE ${kind}: longest main-thread task ${Math.round(longest)} ms`);
    expect(longest).toBeLessThan(BUDGET_MS);
  });
}
