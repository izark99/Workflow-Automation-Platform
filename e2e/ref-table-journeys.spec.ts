import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Browser, Download, Page } from '@playwright/test';
import { seedSnapshot } from '../src/store/seed';
import type { RefTableRecord } from '../src/store/types';

// Phase 14, G3 (SPEC 21.7): a table file made in one browser context is imported as the admin in a clean one; an invalid file saves nothing; a user has no import
// button and a call from the page is refused; a taken name is refused; and the journeys make no request except static files (the local store makes none).
const PATH = '/reference-tables';

/** A table with a published past version, a published current one and a draft, hard text, empty cells and the four types. */
const SOURCE: RefTableRecord = {
  id: 'ref-source',
  name: 'Allowance grid',
  description: 'Nguyễn, "quoted"\nsecond line',
  versions: [
    { versionNo: 1, validFrom: '2026-01-01', validTo: '2026-06-30', status: 'published', columns: [{ name: 'Grade', type: 'text' }, { name: 'Cap', type: 'number' }, { name: 'Since', type: 'date' }, { name: 'Paid', type: 'boolean' }], rows: [['A, "one"', 30.5, '2026-01-01', true], ['Nguyễn\nline', null, null, null]] },
    { versionNo: 2, validFrom: '2026-07-01', validTo: null, status: 'published', columns: [{ name: 'Grade', type: 'text' }, { name: 'Cap', type: 'number' }, { name: 'Since', type: 'date' }, { name: 'Paid', type: 'boolean' }], rows: [['A', 40, '2026-07-01', false], ['007', 0.0000001, '2026-07-02', true]] },
    { versionNo: 3, validFrom: '2027-01-01', validTo: null, status: 'draft', columns: [{ name: 'Grade', type: 'text' }], rows: [['Z']] },
  ],
};

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Import table file' });
const importButton = (page: Page) => dialog(page).getByRole('button', { name: 'Import', exact: true });
const withSource = (s: ReturnType<typeof seedSnapshot>) => {
  s.refTables.push(structuredClone(SOURCE));
  return s;
};
const seedPage = (page: Page, snapshot: object) => page.addInitScript((j) => localStorage.setItem('dfw.seed', j), JSON.stringify(snapshot));

/** What the page holds: every table with its versions, read through the store of the page. */
const tablesOf = (page: Page) =>
  page.evaluate(async () => (await (window as unknown as { dfwStore: { listRefTables: () => Promise<RefTableRecord[]> } }).dfwStore.listRefTables()).map(({ name, description, versions }) => ({ name, description, versions })));

/** Every request of a page: the journeys may load the files of the app and nothing else. */
function watch(page: Page, into: string[]): void {
  page.on('request', (r) => into.push(`${r.method()} ${r.url()}${r.postData() ? ' (with a body)' : ''}`));
}
const notStatic = (seen: string[], origin: string) => seen.filter((s) => !s.startsWith('GET ') || !s.slice(4).startsWith(origin) || s.includes('(with a body)'));

async function exportTableFile(browser: Browser, seen: string[]): Promise<{ name: string; text: string }> {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  watch(page, seen);
  await seedPage(page, withSource(seedSnapshot()));
  await page.goto(`${PATH}?table=${SOURCE.id}`);
  await expect(page.getByRole('heading', { name: SOURCE.name, level: 2 })).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent('download'), (async () => { await page.getByRole('button', { name: 'Export this table' }).click(); await page.getByRole('option', { name: 'Whole table (.reftable.json)', exact: true }).click(); })()]) as [Download, void];
  const out = { name: file.suggestedFilename(), text: readFileSync((await file.path())!, 'utf8') };
  await context.close();
  return out;
}

test('a table file made in one browser context imports as the admin in a clean one: the same table, every version a draft, the dates kept, and no request but static files', async ({ browser }) => {
  const seen: string[] = [];
  const made = await exportTableFile(browser, seen);
  expect(made.name).toBe('Allowance grid.reftable.json');

  const context = await browser.newContext();
  const page = await context.newPage();
  watch(page, seen);
  await page.goto(PATH);
  await expect(page.getByRole('heading', { name: 'Reference tables', level: 1 })).toBeVisible();
  expect((await tablesOf(page)).some((t) => t.name === SOURCE.name)).toBe(false); // the clean context has never seen this table
  await page.getByRole('button', { name: 'Import table file' }).click();
  await dialog(page).locator('input[type=file]').setInputFiles({ name: made.name, mimeType: 'application/json', buffer: Buffer.from(made.text) });
  await expect(dialog(page).getByLabel('Table name')).toHaveValue('Allowance grid');
  await expect(dialog(page)).toContainText('Version 3: 1 Jan 2027 to no end, 1 row, 1 column');
  await importButton(page).click();
  await expect(page.getByRole('status').filter({ hasText: 'Imported "Allowance grid" with 3 versions as drafts' })).toBeVisible();

  const imported = (await tablesOf(page)).find((t) => t.name === SOURCE.name)!;
  expect(imported.description).toBe(SOURCE.description);
  expect(imported.versions.map((v) => v.versionNo)).toEqual([1, 2, 3]);
  expect(imported.versions.every((v) => v.status === 'draft')).toBe(true); // a published version arrives as a draft
  SOURCE.versions.forEach((v, i) => {
    const got = imported.versions[i]!;
    expect([got.validFrom, got.validTo]).toEqual([v.validFrom, v.validTo]);
    expect(got.columns).toEqual(v.columns);
    expect(got.rows).toEqual(v.rows); // cell by cell: hard text, empty cells, a very small number
  });
  // The screen shows the new table with its drafts.
  await expect(page.getByRole('heading', { name: SOURCE.name, level: 2 })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Versions' }).getByRole('button')).toHaveCount(3);
  const origin = new URL(page.url()).origin;
  await context.close();

  // The two contexts together made no request that is not a static file of the app (the local store makes none).
  expect(notStatic(seen, origin)).toEqual([]);
  expect(seen.length).toBeGreaterThan(0);
});

test('the test that watches requests does fail on a request that is not a static file', async ({ page }) => {
  const seen: string[] = [];
  watch(page, seen);
  await page.goto(PATH);
  await page.evaluate(() => fetch('https://example.invalid/leak', { method: 'POST', body: 'x' }).catch(() => undefined));
  expect(notStatic(seen, new URL(page.url()).origin).length).toBeGreaterThan(0);
});

test('an invalid file saves nothing: the tables are exactly as before, also after a try to import', async ({ page }) => {
  await page.goto(PATH);
  await expect(page.getByRole('heading', { name: 'Reference tables', level: 1 })).toBeVisible();
  const before = await tablesOf(page);
  await page.getByRole('button', { name: 'Import table file' }).click();
  const bad = { format: 'data-flow-reference-table', formatVersion: 1, name: 'Broken', description: '', versions: [{ validFrom: '2026-02-30', validTo: null, columns: [{ name: 'A', type: 'text' }, { name: 'a', type: 'text' }], rows: [['x']] }] };
  await dialog(page).locator('input[type=file]').setInputFiles({ name: 'Broken.reftable.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bad)) });
  await expect(dialog(page)).toContainText('This file cannot be imported.');
  await expect(dialog(page)).toContainText('Version 1: ');
  await expect(importButton(page)).toBeDisabled();
  await importButton(page).click({ force: true }).catch(() => undefined);
  expect(await tablesOf(page)).toEqual(before);
});

test('a taken name is refused in the dialog, and at the store when the name was taken after the dialog checked it', async ({ browser }) => {
  const seen: string[] = [];
  const made = await exportTableFile(browser, seen);
  const page = await (await browser.newContext()).newPage();
  await page.goto(PATH);
  await expect(page.getByRole('heading', { name: 'Reference tables', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Import table file' }).click();
  await dialog(page).locator('input[type=file]').setInputFiles({ name: made.name, mimeType: 'application/json', buffer: Buffer.from(made.text) });
  await dialog(page).getByLabel('Table name').fill('ot limits');
  await expect(dialog(page)).toContainText('A table with this name exists already.');
  await expect(importButton(page)).toBeDisabled();
  // Another admin session makes the table first: the dialog does not know, so the store refuses, and nothing is made.
  await dialog(page).getByLabel('Table name').fill('Raced name');
  await page.evaluate(() => (window as unknown as { dfwStore: { createRefTable: (i: object) => Promise<unknown> } }).dfwStore.createRefTable({ name: 'raced NAME', description: '', columns: [] }));
  await importButton(page).click();
  await expect(dialog(page)).toContainText('The table was not made.');
  expect((await tablesOf(page)).filter((t) => t.name.toLowerCase() === 'raced name')).toHaveLength(1);
});

test('a user has no import button, and a call from the page is refused by the store', async ({ page }) => {
  await seedPage(page, { ...seedSnapshot(), currentUserId: 'user-lan' });
  await page.goto(PATH);
  await expect(page.getByRole('heading', { name: 'Reference tables', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import table file' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Import file' })).toHaveCount(0);
  const before = await tablesOf(page);
  const refusals = await page.evaluate(async () => {
    const store = (window as unknown as { dfwStore: Record<string, (...a: unknown[]) => Promise<unknown>> }).dfwStore;
    const tries = [
      () => store.createRefTable!({ name: 'By a user', description: '', columns: [{ name: 'a', type: 'text' }] }),
      () => store.importRefTable!({ target: { kind: 'newTable', name: 'By a user 2', description: '' }, columns: [{ name: 'a', type: 'text' }], rows: [['x']] }),
    ];
    const out: string[] = [];
    for (const attempt of tries) {
      try {
        await attempt();
        out.push('accepted');
      } catch (e) {
        out.push((e as { code?: string }).code ?? 'error');
      }
    }
    return out;
  });
  expect(refusals).toEqual(['forbidden', 'forbidden']);
  expect(await tablesOf(page)).toEqual(before);
});
