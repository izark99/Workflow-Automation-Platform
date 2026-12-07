import { test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { EXAMPLE_FLOWS } from '../src/engine/flow-io/brief/examples';
import { xlsxBytes } from '../scripts/lib/refimport-fixtures';
import { csvOf, expectWorkbook, lcg, pick } from './new-steps-kit';
import type { RunReply } from './page';

// G1 of Phase 13 (SPEC 20.6 point 3): each of the three example flows of the AI brief runs through the real engine in Chromium on generated
// files, and the workbook it writes equals the rows that this test computes with a plain loop. Nothing here reads `testcase/`, and the
// reference table of the second example is generated here.

const example = (id: string) => EXAMPLE_FLOWS.find((e) => e.id === id)!.flow;

async function run(page: Page, id: string, files: Record<string, string>, reference?: { sheets: Record<string, (string | number | null)[][]> }): Promise<RunReply> {
  await page.goto('/acceptance/index.html');
  await page.waitForFunction(() => typeof window.runDataset === 'function');
  const args = {
    flow: example(id),
    effectiveDate: '2026-09-30',
    files: Object.fromEntries(Object.entries(files).map(([key, text]) => [key, { name: `${key}.csv`, base64: Buffer.from(text).toString('base64') }])),
    ...(reference
      ? {
          reference: {
            base64: Buffer.from(xlsxBytes(Object.entries(reference.sheets).map(([name, rows]) => ({ name, rows })))).toString('base64'),
            validFrom: '2026-01-01',
            sheets: Object.keys(reference.sheets),
          },
        }
      : {}),
  };
  return page.evaluate((a) => window.runDataset(a), args as never);
}

test.describe('the example flows of the AI brief', () => {
  test('small: keeps the rows where Hours is more than 8', async ({ page }) => {
    const rand = lcg(41);
    const rows = Array.from({ length: 60 }, (_, i) => [`E${String(i + 1).padStart(3, '0')}`, pick(rand, [6, 7.5, 8, 8.5, 9, 10.5, 12]), `D${(i % 28) + 1}`]);
    const reply = await run(page, 'small', { Timesheet: csvOf(['Employee', 'Hours', 'Day'], rows) });
    expectWorkbook(reply, [{ name: 'Long days', columns: ['Employee', 'Hours', 'Day'], rows: rows.filter((r) => (r[1] as number) > 8) }]);
  });

  test('lookup: brings the price from a generated reference table and adds Amount, 0 when there is no price', async ({ page }) => {
    const rand = lcg(42);
    const prices: [string, number][] = [['Pen', 1.25], ['Book', 12.5], ['Bag', 30], ['Lamp', 18.75]];
    const products = [...prices.map((p) => p[0]), 'Cable', 'Mug'];
    const orders = Array.from({ length: 70 }, (_, i) => [`O${String(i + 1).padStart(3, '0')}`, pick(rand, products), 1 + Math.floor(rand() * 9)]);
    const price = new Map(prices);
    const expected = orders.map(([order, product, qty]) => {
      const p = price.get(product as string) ?? null;
      return [order!, product!, qty!, p, (qty as number) * (p ?? 0)];
    });
    const reply = await run(page, 'lookup', { Orders: csvOf(['Order', 'Product', 'Qty'], orders) }, { sheets: { Prices: [['Product', 'Price'], ...prices] } });
    expectWorkbook(reply, [{ name: 'Orders', columns: ['Order', 'Product', 'Qty', 'Price', 'Amount'], rows: expected }]);
  });

  test('sheets: the total of each region and month, and the table with one column for each month, on two sheets', async ({ page }) => {
    const rand = lcg(43);
    const regions = ['North', 'South', 'East'];
    const months = ['Jan', 'Feb', 'Mar'];
    const rows = Array.from({ length: 90 }, () => [pick(rand, regions), pick(rand, months), Math.floor(rand() * 50) * 10]);
    // South has no sales in Feb, so that the cell of the table is filled with 0.
    const kept = rows.filter((r) => !(r[0] === 'South' && r[1] === 'Feb'));
    kept.push(['South', 'Jan', 70], ['North', 'Feb', 20], ['East', 'Mar', 30], ['South', 'Mar', 40]);
    const total = new Map<string, number>();
    for (const [region, month, amount] of kept) total.set(`${region}|${month}`, (total.get(`${region}|${month}`) ?? 0) + (amount as number));
    const sortedRegions = [...regions].sort();
    const sortedMonths = [...months].sort();
    const totals = sortedRegions.flatMap((region) => sortedMonths.filter((m) => total.has(`${region}|${m}`)).map((m) => [region, m, total.get(`${region}|${m}`)!]));
    const matrix = sortedRegions.map((region) => [region, ...sortedMonths.map((m) => total.get(`${region}|${m}`) ?? 0)]);
    const reply = await run(page, 'sheets', { Sales: csvOf(['Region', 'Month', 'Amount'], kept) });
    expectWorkbook(reply, [
      { name: 'Totals', columns: ['Region', 'Month', 'Total'], rows: totals },
      { name: 'By month', columns: ['Region', ...sortedMonths], rows: matrix },
    ]);
  });
});
