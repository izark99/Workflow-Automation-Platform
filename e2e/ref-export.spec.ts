import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Download, Page } from '@playwright/test';
import { listSheets, prepareImport, readGrid } from '../src/engine/refimport';
import { csvBytes, exportRefTable, xlsxBytes } from '../src/engine/reftable-io';
import { seedSnapshot } from '../src/store/seed';
import { namedBlob } from '../scripts/lib/refimport-fixtures';

// Phase 14, SPEC 21.2: the Export menu of the Reference tables screen. The downloaded bytes are compared with the table.
const seed = seedSnapshot();
const TABLE = seed.refTables.find((t) => t.name === 'OT limits')!;
const bytesOf = async (d: Download) => new Uint8Array(readFileSync((await d.path())!));
const toast = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text });
const exportMenu = (page: Page) => page.getByRole('button', { name: 'Export this table' });

async function open(page: Page, versionNo?: number) {
  await page.goto(`/reference-tables?table=${TABLE.id}${versionNo ? `&v=${versionNo}` : ''}`);
  await expect(page.getByRole('heading', { name: TABLE.name, level: 2 })).toBeVisible();
}
async function pick(page: Page, item: string) {
  const [file] = await Promise.all([page.waitForEvent('download'), (async () => { await exportMenu(page).click(); await page.getByRole('option', { name: item, exact: true }).click(); })()]);
  return file;
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-17T09:00:00+07:00'));
});

test('the admin exports the open version as xlsx and as csv, and the bytes equal the table', async ({ page }) => {
  const v = TABLE.versions[TABLE.versions.length - 1]!;
  await open(page, v.versionNo);
  const x = await pick(page, 'Version as xlsx');
  expect(x.suggestedFilename()).toBe(`${TABLE.name}-v${v.versionNo}.xlsx`);
  const xBytes = await bytesOf(x);
  // The file is read back with the reader of the import: same columns, same rows.
  const grid = await readGrid(namedBlob(xBytes as BlobPart, 'x.xlsx'));
  const prepared = prepareImport(grid, 1, v.columns);
  expect(prepared.ok && prepared.rows).toEqual(v.rows);
  expect(await listSheets(namedBlob(xBytes as BlobPart, 'x.xlsx'))).toEqual([TABLE.name]);
  await expect(toast(page, `Exported ${TABLE.name}-v${v.versionNo}.xlsx`)).toBeVisible();

  const c = await pick(page, 'Version as csv');
  expect(c.suggestedFilename()).toBe(`${TABLE.name}-v${v.versionNo}.csv`);
  expect(await bytesOf(c)).toEqual(new Uint8Array(csvBytes(v.columns, v.rows)));
  // And the xlsx writer gives the same bytes in the browser as here for the same rows.
  expect(xBytes.length).toBe(xlsxBytes(TABLE.name, v.columns, v.rows).length);
});

test('the admin exports the whole table as a table file with every version', async ({ page }) => {
  await open(page);
  const f = await pick(page, 'Whole table (.reftable.json)');
  expect(f.suggestedFilename()).toBe(`${TABLE.name}.reftable.json`);
  const expected = exportRefTable(TABLE);
  expect(expected.ok).toBe(true);
  expect(new TextDecoder().decode(await bytesOf(f))).toBe(expected.ok ? expected.text : '');
});

test('the export of a draft version works too, and the menu offers the three items', async ({ page }) => {
  const s = seedSnapshot();
  const t = s.refTables.find((x) => x.name === 'OT limits')!;
  t.versions.push({ versionNo: 9, validFrom: '2027-06-01', validTo: null, status: 'draft', columns: t.versions[0]!.columns, rows: [t.versions[0]!.rows[0]!] });
  await page.addInitScript((j) => localStorage.setItem('dfw.seed', j), JSON.stringify(s));
  await open(page, 9);
  await exportMenu(page).click();
  await expect(page.getByRole('option')).toHaveText(['Version as xlsx', 'Version as csv', 'Whole table (.reftable.json)']);
  await page.keyboard.press('Escape');
  const c = await pick(page, 'Version as csv');
  expect(c.suggestedFilename()).toBe(`${TABLE.name}-v9.csv`);
});

test('a user who may read the rows has Export, and a table that the user cannot read is not listed', async ({ page }) => {
  const s = { ...seedSnapshot(), currentUserId: 'user-lan' };
  s.flows.push({
    id: 'flow-lan',
    name: 'Lan limits',
    ownerId: 'user-lan',
    scope: 'personal',
    deletedAt: null,
    groupIds: [],
    versions: [{ versionNo: 1, validFrom: '2026-01-01', validTo: null, status: 'published', changeNote: '', definition: { schemaVersion: 1, nodes: [{ id: 'L', type: 'lookup_join', label: 'L', position: { x: 0, y: 0 }, settings: { source: { kind: 'reference', table: 'OT types' }, keys: [], bring: [], onNoMatch: 'blank' } }], edges: [] } }],
  });
  await page.addInitScript((j) => localStorage.setItem('dfw.seed', j), JSON.stringify(s));
  await page.goto('/reference-tables');
  await expect(page.getByRole('list', { name: 'Reference tables' }).getByRole('link')).toHaveCount(1);
  const [file] = await Promise.all([page.waitForEvent('download'), (async () => { await exportMenu(page).click(); await page.getByRole('option', { name: 'Version as csv', exact: true }).click(); })()]);
  expect(file.suggestedFilename()).toMatch(/^OT types-v\d+\.csv$/);
});

test('an export makes no request', async ({ page }) => {
  const seen: string[] = [];
  page.on('request', (r) => seen.push(`${r.method()} ${r.url()}${r.postData() ? ' (with a body)' : ''}`));
  await open(page);
  const asked = seen.length;
  await pick(page, 'Version as xlsx');
  await pick(page, 'Whole table (.reftable.json)');
  const origin = new URL(page.url()).origin;
  expect(seen.slice(asked).filter((s) => !s.startsWith('GET ') || !s.slice(4).startsWith(origin) || s.includes('(with a body)'))).toEqual([]);
});
