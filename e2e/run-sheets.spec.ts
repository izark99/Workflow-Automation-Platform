import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import * as XLSX from 'xlsx';
import { seedSnapshot } from '../src/store/seed';

// T10.11: the Run screen with an Output step that writes several sheets (SPEC 17.2 item 9).
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-17T09:00:00+07:00'));
});

const DATA = `name,hours\n${Array.from({ length: 12 }, (_, i) => `Person ${i + 1},${i + 1}`).join('\n')}\n`;
const csv = { name: 'people.csv', mimeType: 'text/csv', buffer: Buffer.from(DATA) };

/** A published flow: Input -> Filter (hours over 8) -> one Output step with two sheets (Over 8, then Rest); `rest` is the second card. */
async function seed(page: Page, rest: Record<string, unknown> = {}) {
  const s = seedSnapshot();
  const node = (id: string, type: string, settings: Record<string, unknown>, y: number) => ({ id, type, label: id, position: { x: 0, y }, settings });
  s.flows.push({
    id: 'flow-sheets',
    name: 'Sheets flow',
    ownerId: 'user-harold',
    scope: 'personal',
    deletedAt: null,
    groupIds: [],
    versions: [{
      versionNo: 1, validFrom: '2026-01-01', validTo: null, status: 'published', changeNote: 'First version',
      definition: {
        schemaVersion: 6,
        nodes: [
          node('People', 'input_file', { key: 'people', headerRow: 1 }, 0),
          node('Split', 'filter', { condition: '[hours] > 8' }, 96),
          node('Out', 'output', { file: 'Result', format: 'xlsx', sheets: [
            { source: 'Split:match', name: 'Over 8', print: { enabled: true, header: [{ text: 'HOURS', align: 'center', bold: true, size: 'large' }], signers: [] } },
            { source: 'Split:nomatch', name: 'Rest', ...rest },
          ] }, 192),
        ],
        edges: [
          { source: 'People', target: 'Split' },
          { source: 'Split', sourceHandle: 'match', target: 'Out', targetHandle: 'in1' },
          { source: 'Split', sourceHandle: 'nomatch', target: 'Out', targetHandle: 'in2' },
        ],
      },
    }],
  });
  await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify(s));
  await page.goto('/flows/flow-sheets/run');
  await expect(page.getByRole('heading', { name: 'Run flow', level: 1 })).toBeVisible();
  await page.locator('input[type=file]').setInputFiles(csv);
}
const runButton = (page: Page) => page.getByRole('button', { name: /^Run flow$|^Run again$/ });

test('the file is listed once with its number of sheets and the print layout, one download, and one tab for each sheet', async ({ page }) => {
  await seed(page);
  await runButton(page).click();
  const download = page.getByRole('button', { name: /^Download Result\.xlsx$/ });
  await expect(download).toHaveCount(1, { timeout: 60_000 });
  const row = download.locator('..');
  await expect(row).toContainText('2 sheets');
  await expect(row).toContainText('Print layout');
  const tabs = page.getByRole('tablist', { name: 'Output sheets' });
  await expect(tabs.getByRole('tab')).toHaveCount(2);
  await expect(tabs.getByRole('tab').first()).toContainText('Over 8');
  await expect(tabs.getByRole('tab').nth(1)).toContainText('Rest');
  await tabs.getByRole('tab', { name: /Rest/ }).click();
  await expect(page.getByRole('table', { name: /Rest/ }).locator('tbody tr')).toHaveCount(8);
});

test('the downloaded workbook has the sheets in the order of the cards, each with its table and the first with its layout', async ({ page }) => {
  await seed(page);
  await runButton(page).click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Download Result\.xlsx$/ }).click({ timeout: 60_000 })]);
  const wb = XLSX.read(readFileSync((await file.path())!), { type: 'buffer' });
  expect(wb.SheetNames).toEqual(['Over 8', 'Rest']);
  expect(wb.Sheets['Over 8']!.A1!.v).toBe('HOURS');
  const rest = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets.Rest!, { header: 1 });
  expect(rest).toHaveLength(9);
  expect(rest[0]).toEqual(['name', 'hours']);
});

test('an error names the sheet and says what to do', async ({ page }) => {
  await seed(page, { columns: ['Nope'] });
  await runButton(page).click();
  await expect(page.getByRole('alert')).toContainText('Sheet 2 ("Rest")', { timeout: 60_000 });
  await expect(page.getByRole('alert')).toContainText('"Nope"');
});
