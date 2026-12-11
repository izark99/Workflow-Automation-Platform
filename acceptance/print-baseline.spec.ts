import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { readEntryText, readZipDirectory } from '../src/engine/xlsx-stream/zip';
import { csvOf, lcg, pick, runGenerated } from './new-steps-kit';
import type { RunReply } from './page';

// T15.1a (SPEC 22.7, G1 of Phase 15): a layout with no canvas gives the same xlsx bytes as on `main` before Phase 15. The hashes below were
// made on the tree of `main` (the Phase 14 state) with the real engine in Chromium; no fixture of `testcase/` is used. The layouts are
// generated from a seed and cover every setting of the Phase 9 layout. The only part of the file that varies from one run to the next is the
// time stamp that ExcelJS writes into `docProps/core.xml`, so the hash is taken over every part of the zip with those two elements removed.
// To record the hashes again (never to make a failing test pass): `PRINT_BASELINE_RECORD=1 npm run test:acceptance -- print-baseline`.

const NAMES = ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Hoàng Cường', 'Phạm Minh Dũng', 'Đặng Thu Em', 'A very long name that has to wrap inside its cell when the sheet is printed'];
const COLUMN_SETS = [
  ['Id', 'Name', 'Hours', 'Day'],
  ['Id', 'Name', 'Hours', 'Day', 'Note', 'Dept', 'Rate', 'Amount', 'Tax', 'Net', 'Bonus', 'Code'],
];

interface Case {
  name: string;
  columns: string[];
  rows: (string | number)[][];
  print: Record<string, unknown>;
}

const PAPERS = ['A4', 'A3', 'Letter'] as const;
const MARGINS = ['normal', 'narrow', 'wide'] as const;
const SIZES = ['normal', 'large', 'xlarge'] as const;
const ALIGNS = ['left', 'center', 'right'] as const;
// The row counts give 1 page, 2 pages and about 40 pages on A4 portrait at the default scale.
const ROW_COUNTS = [0, 1, 30, 70, 1500];

function cases(): Case[] {
  const rand = lcg(2026);
  const out: Case[] = [];
  for (let n = 0; n < 24; n++) {
    const columns = COLUMN_SETS[n % 2]!;
    const count = ROW_COUNTS[n % ROW_COUNTS.length]!;
    const rows = Array.from({ length: count }, (_, i) =>
      columns.map((c, k) => (k === 0 ? `E${String(i + 1).padStart(4, '0')}` : c === 'Day' ? `2026-09-${String((i % 28) + 1).padStart(2, '0')}` : k % 3 === 2 ? Math.floor(rand() * 800) / 10 : pick(rand, NAMES))),
    );
    const lines = Math.floor(rand() * 4);
    const signers = Math.floor(rand() * 6);
    out.push({
      name: `case ${n}`,
      columns,
      rows,
      print: {
        enabled: true,
        paper: pick(rand, PAPERS),
        orientation: rand() < 0.5 ? 'portrait' : 'landscape',
        margins: pick(rand, MARGINS),
        fitWidth: rand() < 0.6,
        repeatHeader: rand() < 0.7,
        pageNumbers: rand() < 0.7,
        header: Array.from({ length: lines }, (_, i) => ({ text: `Line ${i + 1} {effective_date} {rows} rows`, align: pick(rand, ALIGNS), bold: rand() < 0.5, size: pick(rand, SIZES) })),
        // A fixed text: the tokens `{day}`, `{month}` and `{year}` would change with the day of the run.
        dateLine: signers > 0 && rand() < 0.6 ? 'Hà Nội, ngày 30 tháng 09 năm 2026' : '',
        signers: Array.from({ length: signers }, (_, i) => ({ title: `Signer ${i + 1}`, line: '(Ký, ghi rõ họ tên)', name: rand() < 0.4 ? `Name ${i + 1}` : '' })),
      },
    });
  }
  return out;
}

/** The hash of every part of the file, in the order of the zip directory, without the time stamps of `docProps/core.xml`. */
async function fileHash(bytes: Uint8Array): Promise<string> {
  const blob = new Blob([bytes as BlobPart]);
  const dir = await readZipDirectory(blob);
  const hash = createHash('sha256');
  for (const name of [...dir.keys()].sort()) {
    let text = await readEntryText(blob, dir.get(name)!);
    if (name === 'docProps/core.xml') text = text.replace(/<dcterms:(created|modified)[^>]*>[^<]*<\/dcterms:\1>/g, '');
    hash.update(`${name}\n${text}\n`);
  }
  return hash.digest('hex');
}

function bytesOf(reply: RunReply): Uint8Array {
  if (!reply.ok) throw new Error(`The engine stopped (${reply.code}): ${reply.message}`);
  return new Uint8Array(Buffer.from(reply.files[0]!.base64, 'base64'));
}

/** Hashes made on `main` before Phase 15. */
const BASELINE: Record<string, string> = {
  'case 0': '3bfc6c7bcf2b0cbf6e4c766073be825eeab347a27cc708cd4453eec468708340',
  'case 1': '1ff809b6d721ff487c61ddce399b59c5a7f24115b5937a4ca2f2c326dfacc349',
  'case 2': 'cb0db25c3693a9680f85907b52f5c22d3216c0ee7590a7efe8ef8327f1919f49',
  'case 3': 'ac1403116ee2751297d8c913a119d718fda43556f5932c419a41ee38d0aed021',
  'case 4': '800a7a92f5ea493728736f27933cab6158e48b59a6c47ac019e8a33310ef8fa3',
  'case 5': 'f0986b763dc6f176a162a2dfe5be7e1ed261a8d39e53e483c88e918403ebc76e',
  'case 6': '7bc36d03fec89cec306528a68e6a135c7e75f2fc0727856ad4f5817bc9d0cec1',
  'case 7': '0edb48479aef027041e6d7fefd6feb593761b07f21376e3771cd6d4fdeb4324f',
  'case 8': '32fa41698e526c0628dd5f2a98fd531007e59fc04026d9729ebd7e79f241c8e3',
  'case 9': '7bf8ee5c88c950ee25a77e048a1d8556d6ecdf32eb4c6da03ee2bb274cc2ccd4',
  'case 10': '44f75a9ef92b92b5e8959fe61a8ef499c810b2151f7a7886c44d6c83c3fe2d18',
  'case 11': '43651be83ffac05d53897c684a8a91c7166f842a1ed429d3d2c578403afd8fd0',
  'case 12': '41890dad23a04226f96595501688f0cfb7942dc09870489e3282e2163e32b3e4',
  'case 13': 'bcdcad0f75a2493da9abc7ae0f95801fa7bea8c94a28e402d522c8a0c7a7c0fa',
  'case 14': '3092e90b9e092b6e217d3b8eff6c411982e762fac6ee2baaa8b0219a4b8a3e3c',
  'case 15': 'dc7ba3d9e35ed928512cd26cfc7718f2e18eb395f0b3059803dff8820ce54d3a',
  'case 16': '74baf19c80d9454d419679cd09e2d5f222405b4ca2598cd694974a8c471539d9',
  'case 17': 'fcb17662241482d164fdbd5ea5bc0ca2797dd6666080a0f4940a39117c962f56',
  'case 18': '989d1130a891ccff8936e4929396532920c640700479110562cfe13a08c02932',
  'case 19': 'dfaec06fce6cc9c9d5d3efd31c1df2ba2fd8816ac728abbff6ab17215c79afb7',
  'case 20': 'd9ec51b42fb792aa6d28de8c6ac0883c0c626f7cad389e0f6ff193487aeebcac',
  'case 21': '36a7b87e93d2b9155602915b750de03b279212593d4935a32d58bef6f8e56982',
  'case 22': 'b46cda22c71b7ab6e15634a1b9d897641ad7920dde31a783626785120080dba6',
  'case 23': '9b98081a9a65c1ba07ca32d511829869f807b2e1e586cb67dfe193a8b7f40896',
};

test.describe('A layout with no canvas', () => {
  test.setTimeout(240_000);
  test('gives the same xlsx bytes as on main (SPEC 22.7)', async ({ page }) => {
    const found: Record<string, string> = {};
    for (const c of cases()) {
      const files = { File: { name: 'people.csv', text: csvOf(c.columns, c.rows) } };
      const run = (): Promise<RunReply> => runGenerated(page, { inputs: ['File'], files, nodes: [], edges: [], outputs: [{ sheet: 'Report', from: 'in_File', print: c.print }] });
      const first = await fileHash(bytesOf(await run()));
      // The same layout twice: the hash must not depend on the clock.
      expect(await fileHash(bytesOf(await run())), `${c.name} is not stable`).toBe(first);
      found[c.name] = first;
    }
    if (process.env.PRINT_BASELINE_RECORD) {
      console.log(`BASELINE ${JSON.stringify(found, null, 2)}`);
      return;
    }
    expect(Object.keys(BASELINE).length, 'record the baseline first').toBeGreaterThan(0);
    expect(found).toEqual(BASELINE);
  });
});
