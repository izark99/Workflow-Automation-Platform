import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Download, Page } from '@playwright/test';
import { exportFlow } from '../src/engine/flow-io/export';
import type { FlowDefinition } from '../src/engine/flow/types';
import { seedSnapshot } from '../src/store/seed';

// Phase 13, SPEC 20.2: Export on the Versions screen (the version as saved) and in the builder (the canvas as it is now).
const TIMESHEET = seedSnapshot().flows.find((f) => f.id === 'flow-timesheet')!;
const versionOf = (n: number) => TIMESHEET.versions.find((v) => v.versionNo === n)!;
const expected = (n: number) => exportFlow(versionOf(n).definition as FlowDefinition, TIMESHEET.name, n);
const textOf = async (d: Download) => readFileSync((await d.path())!, 'utf8');
const toast = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text });

/** Every request of a page: an export may load the app and nothing else, and sends nothing. */
function watch(page: Page): string[] {
  const seen: string[] = [];
  page.on('request', (r) => seen.push(`${r.method()} ${r.url()}${r.postData() ? ' (with a body)' : ''}`));
  return seen;
}
const onlyStaticFiles = (seen: string[], origin: string) => seen.filter((s) => !s.startsWith('GET ') || !s.slice(4).startsWith(origin) || s.includes('(with a body)'));

test('the Versions screen exports the version as it is saved: a draft and a published one', async ({ page }) => {
  const seen = watch(page);
  await page.goto('/flows/flow-timesheet/versions');
  const asked = seen.length;

  const [draft] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export v4' }).click()]);
  expect(draft.suggestedFilename()).toBe(expected(4).fileName);
  expect(await textOf(draft)).toBe(expected(4).text);
  await expect(toast(page, `Exported ${expected(4).fileName}`)).toBeVisible();

  const [published] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export v3' }).click()]);
  expect(published.suggestedFilename()).toBe(expected(3).fileName);
  expect(await textOf(published)).toBe(expected(3).text);

  // No request that carries anything: the file is made in the browser (only static files of the app may still load, such as fonts).
  expect(onlyStaticFiles(seen.slice(asked), new URL(page.url()).origin)).toEqual([]);
});

test('every row has an Export button of 32 px, also for a member who cannot edit', async ({ page }) => {
  await page.goto('/flows/flow-timesheet/versions');
  const buttons = page.getByRole('button', { name: /^Export v\d$/ });
  await expect(buttons).toHaveCount(4);
  for (let i = 0; i < 4; i++) expect(Math.round((await buttons.nth(i).boundingBox())!.height)).toBe(32);
});

test('the builder exports the canvas as it is, with a step that is not connected and not saved', async ({ page }) => {
  const seen = watch(page);
  await page.goto('/flows/flow-insurance/versions/1');
  await expect(page.getByRole('complementary', { name: 'Step types' })).toBeVisible();
  await page.getByRole('button', { name: 'Add step Sort' }).click();
  await expect(page.getByText('Unsaved changes')).toBeVisible();
  const asked = seen.length;

  await page.getByRole('button', { name: 'More' }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('option', { name: 'Export version' }).click()]);
  const text = await textOf(file);
  const flow = JSON.parse(text) as FlowDefinition;
  expect(flow.nodes.some((n) => n.type === 'sort')).toBe(true);
  expect(file.suggestedFilename()).toMatch(/-v1\.flow\.json$/);
  expect(text.endsWith('}\n')).toBe(true);
  // The same bytes that exportFlow gives for what the file holds.
  expect(text).toBe(exportFlow(flow, flow.name ?? '', 1).text);
  await expect(toast(page, 'Exported ')).toBeVisible();
  expect(onlyStaticFiles(seen.slice(asked), new URL(page.url()).origin)).toEqual([]);
});

test('a published version in the builder, a read-only view, exports the same file as the Versions screen', async ({ page }) => {
  await page.goto('/flows/flow-timesheet/versions/3');
  await expect(page.getByRole('complementary', { name: 'Step types' })).toBeVisible();
  const more = page.getByRole('button', { name: 'More' });
  expect(Math.round((await more.boundingBox())!.height)).toBe(40);
  await more.click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('option', { name: 'Export version' }).click()]);
  expect(await textOf(file)).toBe(expected(3).text);
});

test('a member of the group of a shared flow exports it', async ({ page }) => {
  // Lan is in the group HR Payroll, which shares the timesheet flow with her.
  await page.addInitScript((json) => localStorage.setItem('dfw.seed', json), JSON.stringify({ ...seedSnapshot(), currentUserId: 'user-lan' }));
  await page.goto('/flows/flow-timesheet/versions');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export v3' }).click()]);
  expect(await textOf(file)).toBe(expected(3).text);
});

test('the only requests of the page are static files of the app', async ({ page }) => {
  const seen = watch(page);
  await page.goto('/flows/flow-timesheet/versions');
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export v3' }).click()]);
  const origin = new URL(page.url()).origin;
  expect(onlyStaticFiles(seen, origin)).toEqual([]);
});
