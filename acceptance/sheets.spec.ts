import * as XLSX from 'xlsx';
import { expect, test } from '@playwright/test';
import { readEntryText, readZipDirectory } from '../src/engine/xlsx-stream/zip';
import { csvOf, lcg, pick, runGenerated } from './new-steps-kit';
import type { Generated } from './new-steps-kit';
import type { RunReply } from './page';

// G1 of Phase 10: a generated flow with one Output step and three sheets (two from the two outputs of one Filter, one with a print layout)
// runs through the real engine in Chromium, and every sheet equals the same sheet of three Output steps with one file name.

const NAMES = ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Hoàng Cường', 'Phạm Minh Dũng', 'Đặng Thu Em'];
const rand = lcg(23);
const rows = Array.from({ length: 80 }, (_, i) => [`E${String(i + 1).padStart(3, '0')}`, pick(rand, NAMES), Math.floor(rand() * 10), i % 9 === 0 ? 'n/a' : String((i % 7) * 11)]);
const files = { File: { name: 'people.csv', text: csvOf(['Id', 'Name', 'Hours', 'Code'], rows) } };
const filter = { id: 'f', type: 'filter', settings: { condition: '[Hours] >= 5' } };
const common = { inputs: ['File'], files, nodes: [filter], edges: [{ source: 'in_File', target: 'f' }] };

const print = {
  enabled: true,
  paper: 'A4',
  orientation: 'landscape',
  margins: 'narrow',
  fitWidth: true,
  repeatHeader: true,
  pageNumbers: true,
  header: [{ text: 'GIỜ CÔNG {month_year}', align: 'center', bold: true, size: 'large' }],
  dateLine: '',
  signers: [{ title: 'Người lập biểu', line: '(Ký, ghi rõ họ tên)', name: '' }],
};

const sheets = [
  { from: 'f', handle: 'match', name: 'Over 5', sort: [{ column: 'Hours', direction: 'desc' }] },
  { from: 'f', handle: 'nomatch', name: 'Under 5', columns: ['Id', 'Hours'] },
  { from: 'in_File', name: 'All', print, numberLikeText: ['Code'] },
];

function bytesOf(reply: RunReply): Uint8Array {
  if (!reply.ok) throw new Error(`The engine stopped (${reply.code}): ${reply.message}`);
  return new Uint8Array(Buffer.from(reply.files[0]!.base64, 'base64'));
}
async function part(bytes: Uint8Array, name: string): Promise<string> {
  const blob = new Blob([bytes as BlobPart]);
  return readEntryText(blob, (await readZipDirectory(blob)).get(name)!);
}
const grid = (bytes: Uint8Array, sheet: string) => XLSX.utils.sheet_to_json<unknown[]>(XLSX.read(bytes, { type: 'array', cellDates: true }).Sheets[sheet]!, { header: 1, raw: true, defval: null });

const asSteps: Generated = {
  ...common,
  outputs: sheets.map(({ from, handle, name, print: p }) => ({ sheet: name, from, ...(handle ? { handle } : {}), ...(p ? { print: p } : {}) })),
};

test.describe('Output with several sheets', () => {
  test('one step with three sheets equals three steps with one file name, cell by cell, in the same order', async ({ page }) => {
    const one = bytesOf(await runGenerated(page, { ...common, outputs: [], sheetsStep: { sheets } }));
    // The three-step flow has no sort, columns or number-like text on its steps, so the sheets of the one-step flow that have them are compared on their own below.
    const plain = { ...common, outputs: [], sheetsStep: { sheets: sheets.map(({ from, handle, name, print: p }) => ({ from, ...(handle ? { handle } : {}), name, ...(p ? { print: p } : {}) })) } };
    const bare = bytesOf(await runGenerated(page, plain));
    const three = bytesOf(await runGenerated(page, asSteps));
    expect(XLSX.read(bare, { type: 'array' }).SheetNames).toEqual(['Over 5', 'Under 5', 'All']);
    expect(XLSX.read(three, { type: 'array' }).SheetNames).toEqual(['Over 5', 'Under 5', 'All']);
    for (const name of ['Over 5', 'Under 5', 'All']) expect(grid(bare, name), name).toEqual(grid(three, name));
    // The sort and the columns of a sheet are its own.
    const over = grid(one, 'Over 5');
    const hours = over.slice(1).map((r) => r[2] as number);
    expect(hours).toEqual([...hours].sort((a, b) => b - a));
    expect(hours.every((h) => h >= 5)).toBe(true);
    expect(grid(one, 'Under 5')[0]).toEqual(['Id', 'Hours']);
    expect(grid(one, 'Under 5').length - 1 + hours.length).toBe(rows.length);
  });

  test('the sheet with a layout has the page setup of the layout, and the others have none', async ({ page }) => {
    const bytes = bytesOf(await runGenerated(page, { ...common, outputs: [], sheetsStep: { sheets } }));
    const printed = await part(bytes, 'xl/worksheets/sheet3.xml');
    expect(printed).toContain('orientation="landscape"');
    expect(printed).toContain('paperSize="9"');
    expect(printed).toContain('<oddFooter>');
    for (const n of [1, 2]) {
      const xml = await part(bytes, `xl/worksheets/sheet${n}.xml`);
      expect(xml, `sheet ${n}`).not.toContain('orientation="landscape"');
      expect(xml, `sheet ${n}`).not.toContain('<rowBreaks');
      expect(xml, `sheet ${n}`).not.toContain('<mergeCell ');
      expect(xml, `sheet ${n}`).not.toContain('<oddFooter>');
    }
    expect(XLSX.read(bytes, { type: 'array' }).Sheets.All!.A1!.v).toBe('GIỜ CÔNG 09/2026');
  });

  test('the old Output settings write the same sheet as a step with one card, and the same bytes as themselves', async ({ page }) => {
    const old: Generated = { ...common, outputs: [{ sheet: 'Rows', from: 'f', handle: 'match' }] };
    const a = bytesOf(await runGenerated(page, old));
    const b = bytesOf(await runGenerated(page, old));
    const card = bytesOf(await runGenerated(page, { ...common, outputs: [], sheetsStep: { sheets: [{ from: 'f', handle: 'match', name: 'Rows' }] } }));
    for (const entry of ['xl/worksheets/sheet1.xml', 'xl/workbook.xml']) {
      expect(await part(a, entry), entry).toBe(await part(b, entry));
      expect(await part(card, entry), entry).toBe(await part(a, entry));
    }
    expect(grid(card, 'Rows')).toEqual(grid(a, 'Rows'));
  });

  test('refuses what SPEC 17.2 item 6 lists, with a message that names the sheet', async ({ page }) => {
    const stop = async (g: Generated): Promise<string> => {
      const reply = await runGenerated(page, g);
      expect(reply.ok).toBe(false);
      return reply.ok ? '' : reply.message;
    };
    // A card that does not match its connection.
    expect(await stop({ ...common, outputs: [], sheetsStep: { sheets: [{ ...sheets[0]!, source: 'f:nomatch' }, sheets[1]!] } })).toMatch(/Sheet 1 \("Over 5"\)[^.]*f:nomatch/);
    // A source that does not exist.
    expect(await stop({ ...common, outputs: [], sheetsStep: { sheets: [{ ...sheets[0]!, source: 'nope:out' }, sheets[1]!] } })).toMatch(/Sheet 1 \("Over 5"\)[^.]*nope:out/);
    // Two sheets with one name, ignoring case.
    expect(await stop({ ...common, outputs: [], sheetsStep: { sheets: [{ ...sheets[0]!, name: 'Same' }, { ...sheets[1]!, name: 'same' }] } })).toContain('Sheet 2 ("same")');
    // A column that the source does not have.
    expect(await stop({ ...common, outputs: [], sheetsStep: { sheets: [sheets[0]!, { ...sheets[1]!, columns: ['Nope'] }] } })).toMatch(/Sheet 2 \("Under 5"\)[^]*"Nope"/);
    // A second connection with the format csv.
    expect(await stop({ ...common, outputs: [], sheetsStep: { format: 'csv', sheets: [sheets[0]!, sheets[1]!] } })).toMatch(/csv[^.]*one table/);
    // More than 20 sheets.
    const many = Array.from({ length: 21 }, (_, i) => ({ from: 'in_File', name: `S${i + 1}` }));
    expect(await stop({ ...common, outputs: [], sheetsStep: { sheets: many } })).toContain('21 sheets');
  });
});
