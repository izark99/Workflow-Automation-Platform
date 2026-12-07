import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import type { LoggedRequest } from '../scripts/lib/request-audit';
import { cdnBundles } from '../src/engine/runner/duckdb-bundles';
import type { ParameterValues } from '../src/engine/flow/parameter-values';
import type { RunArgs, RunReply } from './page';

export interface DatasetConfig {
  /** Values of the flow parameters, by key. */
  parameterValues?: ParameterValues;
  name: string;
  /** Folder of the dataset, relative to the repository root. */
  dir: string;
  effectiveDate: string;
  /** Input files by the logical key of the Input step, relative to `dir`. */
  inputs: Record<string, string>;
  referenceFile?: string;
  referenceSheets?: string[];
  referenceValidFrom?: string;
  expectedFile: string;
}

export interface RanOutput {
  files: { name: string; bytes: Uint8Array }[];
  resolved: unknown;
  /** `same` when the flow that ran is the one that the export and the reader of the import gave back (Phase 13). */
  roundTrip: 'same' | 'unreadable';
}

const b64 = (file: string) => readFileSync(file).toString('base64');

/** Runs a flow on a dataset in the browser page and returns the output files, or throws the engine's message. */
export async function runDataset(page: Page, flow: unknown, ds: DatasetConfig): Promise<RanOutput> {
  await page.goto('/acceptance/index.html');
  await page.waitForFunction(() => typeof window.runDataset === 'function');
  const args: RunArgs = {
    flow,
    effectiveDate: ds.effectiveDate,
    parameterValues: ds.parameterValues,
    files: Object.fromEntries(
      Object.entries(ds.inputs).map(([key, rel]) => [key, { name: path.basename(rel), base64: b64(path.join(ds.dir, rel)) }]),
    ),
    reference: ds.referenceFile
      ? { base64: b64(path.join(ds.dir, ds.referenceFile)), validFrom: ds.referenceValidFrom!, sheets: ds.referenceSheets! }
      : undefined,
  };
  const reply: RunReply = await page.evaluate((a) => window.runDataset(a), args);
  if (!reply.ok) throw new Error(`The engine stopped (${reply.code}): ${reply.message}`);
  return {
    files: reply.files.map((f) => ({ name: f.name, bytes: new Uint8Array(Buffer.from(f.base64, 'base64')) })),
    resolved: reply.resolved,
    roundTrip: reply.roundTrip,
  };
}

/** Records every request of the page from now on, including failed ones and web sockets. Call it before the first goto. */
export function watchRequests(page: Page): LoggedRequest[] {
  const log: LoggedRequest[] = [];
  page.on('request', (r) => log.push({ url: r.url(), method: r.method(), postData: r.postData(), headers: r.headers() }));
  page.on('websocket', (ws) => log.push({ url: ws.url(), method: 'WEBSOCKET', postData: null, headers: {} }));
  return log;
}

/**
 * Code addresses on another origin that this build may load: the four DuckDB-WASM files on jsDelivr when the page was
 * built with `VITE_DUCKDB_SOURCE=cdn` (`npm run test:acceptance:pages`, decision D71), none otherwise.
 */
export function allowedCodeUrls(): string[] {
  if (process.env.VITE_DUCKDB_SOURCE !== 'cdn') return [];
  const pkg = JSON.parse(readFileSync(path.resolve('node_modules/@duckdb/duckdb-wasm/package.json'), 'utf8')) as { version: string };
  const b = cdnBundles(pkg.version);
  return [b.mvp.mainModule, b.mvp.mainWorker, b.eh!.mainModule, b.eh!.mainWorker];
}
