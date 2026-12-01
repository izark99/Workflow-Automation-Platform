import { expect, test } from '@playwright/test';
import { seedSnapshot } from '../src/store/seed';
import { REF_FLOW, seedReferenceStep } from './reference-step-flow';
import { seedRunnableFlow } from './runnable-flow';

// T11.6b: the long actions (Run, Publish, Download, Save draft) use the morph of the button, and the sign-in and change-password
// buttons are 48 px. Every other button is 40 or 32 px (the UI rules check that on every route).
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-17T09:00:00+07:00'));
});

const csv = { name: 'people.csv', mimeType: 'text/csv', buffer: Buffer.from('name,kind\nAnn,WEEK\nBob,MONTH\nCy,YEAR\n') };

test('Run turns into a circle while it runs, shows the check when the run is done, and Download morphs too', async ({ page }) => {
  await seedRunnableFlow(page);
  await page.goto('/flows/flow-run/run');
  await page.locator('input[type=file]').setInputFiles(csv);
  await expect(page.locator('button[data-s]')).toHaveCount(1); // only Run, until there is a result
  const morph = page.locator('button[data-s]').first();
  await expect(morph).toHaveAttribute('data-s', 'idle');
  await morph.click();
  await expect(morph).toHaveAttribute('data-s', /busy|ok/);
  await expect(morph).toHaveAttribute('data-s', 'ok', { timeout: 30_000 });
  await expect(morph).toHaveAttribute('data-s', 'idle', { timeout: 5000 });
  // The result has its download buttons: each one is a morph button as well.
  const download = page.getByRole('button', { name: /^Download / }).first();
  await expect(download).toHaveAttribute('data-s', 'idle');
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  expect(file.suggestedFilename()).toBeTruthy();
  await expect(download).toHaveAttribute('data-s', /busy|ok/);
  await expect(download).toHaveAttribute('data-s', 'idle', { timeout: 5000 });
});

test('Save draft and the Publish button of the dialog are morph buttons', async ({ page }) => {
  await seedReferenceStep(page, {});
  await page.goto(REF_FLOW);
  await expect(page.getByRole('button', { name: 'Save draft' })).toHaveAttribute('data-s', 'idle');
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Publish', exact: true })).toHaveAttribute('data-s', 'idle');
});

test('the sign-in and the change-password buttons are 48 px', async ({ page }) => {
  const snapshot = seedSnapshot();
  snapshot.users.find((u) => u.id === 'user-harold')!.mustChangePassword = true;
  await page.addInitScript(([auth, seed]) => {
    localStorage.setItem('dfw.auth', auth!);
    localStorage.setItem('dfw.seed', seed!);
  }, [JSON.stringify([{ email: 'harold@example.com', password: 'correct horse battery' }]), JSON.stringify(snapshot)] as const);
  await page.goto('/flows');
  const submit = page.getByRole('button', { name: 'Sign in', exact: true });
  expect(Math.round((await submit.boundingBox())!.height)).toBe(48);
  await page.getByLabel('Email').fill('harold@example.com');
  await page.getByLabel('Password').fill('correct horse battery');
  await submit.click();
  const save = page.getByRole('button', { name: 'Save password' });
  await expect(save).toBeVisible();
  expect(Math.round((await save.boundingBox())!.height)).toBe(48);
});
