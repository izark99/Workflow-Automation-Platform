// T9.22: the fields of the print layout take a parameter like the other settings (SPEC 13.3 and 16.1).
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import * as XLSX from 'xlsx';
import { seedSnapshot } from '../src/store/seed';
import { readEntryText, readZipDirectory } from '../src/engine/xlsx-stream/zip';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-17T09:00:00+07:00'));
});

const panel = (page: Page) => page.getByRole('complementary', { name: 'Step settings' });
const group = (page: Page) => panel(page).getByRole('group', { name: 'Print layout' });
const csv = (rows: number) => ({ name: 'data.csv', mimeType: 'text/csv', buffer: Buffer.from(`name,hours\n${Array.from({ length: rows }, (_, i) => `Person ${i + 1},${(i % 8) + 1}`).join('\n')}\n`) });

const PARAMETERS = [
  { key: 'orient', label: 'Page orientation', type: 'list', options: ['portrait', 'landscape'], required: true, default: 'portrait' },
  { key: 'title', label: 'Report title', type: 'text', required: false, default: 'BÁO CÁO' },
  { key: 'bold', label: 'Bold title', type: 'boolean', required: false, default: true },
  { key: 'who', label: 'Signer', type: 'text', required: false, default: 'Giám đốc' },
];

/** A draft flow with an Input file and an Output step whose layout has one header line and one signer, and four parameters. */
async function seed(page: Page, status: 'draft' | 'published' = 'draft') {
  const s = seedSnapshot();
  const node = (id: string, type: string, settings: Record<string, unknown>, y: number) => ({ id, type, label: id, position: { x: 0, y }, settings });
  s.flows.push({
    id: 'flow-pp', name: 'Print parameters', ownerId: 'user-harold', scope: 'personal', deletedAt: null, groupIds: [],
    versions: [{ versionNo: 1, validFrom: '2026-01-01', validTo: null, status, changeNote: '', definition: {
      schemaVersion: 5,
      parameters: PARAMETERS,
      nodes: [
        node('People', 'input_file', { key: 'people', headerRow: 1 }, 0),
        node('Out', 'output', { file: 'Result', format: 'xlsx', sheet: 'People', print: { enabled: true, header: [{ text: 'Fixed title', align: 'center', bold: true, size: 'large' }], signers: [{ title: 'Maker', line: '(Ký)', name: '' }] } }, 96),
      ],
      edges: [{ source: 'People', target: 'Out' }],
    } }],
  } as never);
  await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify(s));
}

async function openOutput(page: Page) {
  await seed(page);
  await page.goto('/flows/flow-pp/versions/1');
  await page.locator('.react-flow__node').filter({ hasText: 'Out' }).click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
  await expect(group(page)).toBeVisible();
}
const linkButton = (page: Page, field: string) => group(page).getByRole('button', { name: `Use a parameter for ${field}`, exact: true });
const bind = async (page: Page, field: string, parameter: string) => {
  await linkButton(page, field).click();
  await page.getByRole('option', { name: new RegExp(`^${parameter}`) }).click();
};
const reopen = async (page: Page) => {
  await panel(page).getByRole('tab', { name: 'Test' }).click();
  await panel(page).getByRole('tab', { name: 'Configure' }).click();
};

test.describe('Print layout with parameters', () => {
  test('every new field of the group has the link to a parameter: the switch, the page, the date line, each line and each signer', async ({ page }) => {
    await openOutput(page);
    for (const field of ['Print layout', 'Paper', 'Orientation', 'Margins', 'Fit all columns on one page wide', 'Repeat the header row', 'Page numbers', 'Header line 1', 'Alignment of line 1', 'Bold line 1', 'Size of line 1', 'Date line', 'Signer title 1', 'Line under the title 1', 'Signer name (optional) 1']) {
      await expect(linkButton(page, field), field).toBeVisible();
    }
  });

  test('a field is bound to a parameter that fits its type, is kept when the step is opened again, and gives back its fixed value', async ({ page }) => {
    await openOutput(page);
    // A choice takes a text or a list parameter, a switch takes a yes/no parameter, a text takes a text parameter.
    await linkButton(page, 'Orientation').click();
    await expect(page.getByRole('option')).toHaveCount(3);
    await expect(page.getByRole('option', { name: /^Bold title/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await bind(page, 'Orientation', 'Page orientation');
    await expect(group(page).getByRole('button', { name: /^Orientation/ })).toHaveCount(0);
    await expect(group(page)).toContainText('Page orientation');
    await bind(page, 'Header line 1', 'Report title');
    await bind(page, 'Bold line 1', 'Bold title');
    await bind(page, 'Signer title 1', 'Signer');
    await expect(group(page).getByRole('textbox', { name: 'Header line 1' })).toHaveCount(0);
    await expect(group(page).getByRole('switch', { name: 'Bold line 1' })).toHaveCount(0);
    await reopen(page);
    for (const parameter of ['Page orientation', 'Report title', 'Bold title', 'Signer']) await expect(group(page)).toContainText(parameter);
    // Back to a fixed value: the value it had.
    await group(page).getByText('Orientation', { exact: true }).locator('xpath=ancestor::div[contains(@class,"wrap")][1]').getByRole('button', { name: 'Use a fixed value' }).click();
    await expect(group(page).getByRole('button', { name: /^Orientation/ })).toContainText('Portrait');
  });

  test('a binding stays with its line when another line is removed', async ({ page }) => {
    await openOutput(page);
    await group(page).getByRole('button', { name: 'Add line' }).click();
    await bind(page, 'Header line 2', 'Report title');
    await group(page).getByRole('button', { name: 'Remove header line 1' }).click();
    await expect(group(page).getByRole('textbox', { name: /^Header line/ })).toHaveCount(0);
    await expect(group(page)).toContainText('Report title');
    await reopen(page);
    await expect(group(page)).toContainText('Report title');
  });

  test('the Test tab lists the bound fields with what a run uses, and the print preview draws the test values', async ({ page }) => {
    await openOutput(page);
    await bind(page, 'Orientation', 'Page orientation');
    await bind(page, 'Header line 1', 'Report title');
    await panel(page).getByRole('tab', { name: 'Test' }).click();
    const bound = panel(page).getByRole('group', { name: 'Settings that use a parameter' });
    await expect(bound).toContainText('Orientation');
    await expect(bound).toContainText('Header line 1');
    await panel(page).locator('input[type=file]').first().setInputFiles(csv(5));
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    const box = panel(page).getByRole('region', { name: 'Print preview' }).getByRole('img').first();
    await expect(box).toBeVisible({ timeout: 60_000 });
    // The default of the parameter is portrait and the title is "BÁO CÁO".
    const portrait = await box.boundingBox();
    expect(portrait!.width / portrait!.height).toBeLessThan(1);
    expect(((await box.textContent()) ?? '').replace(/\s+/g, '')).toContain('BÁOCÁO');
    // Landscape as a test value: the page is drawn wider than tall.
    await panel(page).getByRole('button', { name: /^Page orientation/ }).click();
    await page.getByRole('option', { name: 'landscape', exact: true }).click();
    await panel(page).getByRole('button', { name: 'Preview first rows' }).click();
    await expect(async () => {
      const landscape = await panel(page).getByRole('region', { name: 'Print preview' }).getByRole('img').first().boundingBox();
      expect(landscape!.width / landscape!.height).toBeGreaterThan(1);
    }).toPass({ timeout: 60_000 });
  });

  test('a run uses the values of the parameters: the orientation and the title of the downloaded file are the ones that were entered', async ({ page }) => {
    test.setTimeout(120_000);
    await seed(page, 'published');
    await page.goto('/flows/flow-pp/versions/1');
    // The published version is read-only: bind in a new version.
    await page.getByRole('button', { name: 'New version' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Create version' }).click();
    await page.locator('.react-flow__node').filter({ hasText: 'Out' }).click();
    await panel(page).getByRole('tab', { name: 'Configure' }).click();
    await bind(page, 'Orientation', 'Page orientation');
    await bind(page, 'Header line 1', 'Report title');
    await page.getByRole('banner').getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'published.' })).toBeVisible();
    await page.getByRole('banner').getByRole('link', { name: 'Run' }).click();
    await page.locator('input[type=file]').first().setInputFiles(csv(5));
    await page.getByRole('button', { name: /^Page orientation/ }).click();
    await page.getByRole('option', { name: 'landscape', exact: true }).click();
    await page.getByRole('textbox', { name: 'Report title' }).fill('TIÊU ĐỀ TỪ THAM SỐ');
    await page.getByRole('button', { name: 'Run flow', exact: true }).click();
    await expect(page.getByRole('heading', { name: /run finished/ })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByRole('button', { name: /^Download .*\.xlsx$/ }).locator('xpath=..')).toContainText('Print layout');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Download .*\.xlsx$/ }).click()]);
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'dfw-')), download.suggestedFilename());
    await download.saveAs(file);
    const bytes = new Uint8Array(readFileSync(file));
    const wb = XLSX.read(bytes, { type: 'array' });
    expect(wb.Sheets.People!.A1!.v).toBe('TIÊU ĐỀ TỪ THAM SỐ');
    const blob = new Blob([bytes as BlobPart]);
    const sheet = await readEntryText(blob, (await readZipDirectory(blob)).get('xl/worksheets/sheet1.xml')!);
    expect(sheet).toContain('orientation="landscape"');
  });
});
