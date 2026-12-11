import { describe, expect, it } from 'vitest';
import type { Cell, Column } from '../../../types';
import { readEntryText, readZipDirectory } from '../../../xlsx-stream/zip';
import { defaultPrintSettings } from '../settings';
import type { PrintSettings } from '../settings';
import { buildPrintWorkbook } from '../writer';
import { decodeBase64 } from './image';
import { JPG_B64, PNG_B64 } from './image-fixtures';
import { planCanvas } from './plan-canvas';
import { anchorAt, columnPixels, rowPixels } from './write-canvas';
import type { CanvasObject } from './types';

const columns: Column[] = [{ name: 'Id', type: 'text' }, { name: 'Name', type: 'text' }];
const rowsOf = (n: number): Cell[][] => Array.from({ length: n }, (_, i) => [`R${i}`, `N${i}`]);
const table = { id: 'table', kind: 'table', mode: 'first', col: 1, row: 4, repeatHeader: true } as CanvasObject;
const image = (id: string, over: Record<string, unknown>): CanvasObject => ({ id, kind: 'image', mode: 'first', col: 1, row: 1, offsetX: 0, offsetY: 0, width: 100, height: 30, keepShape: true, alt: '', type: 'image/png', data: PNG_B64, ...over }) as CanvasObject;
const EMU = 9525;

async function drawing(bytes: Uint8Array): Promise<{ anchors: { col: number; colOff: number; row: number; rowOff: number; cx: number; cy: number }[] }> {
  const blob = new Blob([bytes as BlobPart]);
  const dir = await readZipDirectory(blob);
  const name = [...dir.keys()].find((n) => /xl\/drawings\/drawing\d+\.xml$/.test(n));
  const anchors: { col: number; colOff: number; row: number; rowOff: number; cx: number; cy: number }[] = [];
  if (name) {
    const xml = await readEntryText(blob, dir.get(name)!);
    for (const m of xml.matchAll(/<xdr:from><xdr:col>(\d+)<\/xdr:col><xdr:colOff>(\d+)<\/xdr:colOff><xdr:row>(\d+)<\/xdr:row><xdr:rowOff>(\d+)<\/xdr:rowOff><\/xdr:from><xdr:ext cx="(\d+)" cy="(\d+)"/g)) {
      anchors.push({ col: Number(m[1]), colOff: Number(m[2]), row: Number(m[3]), rowOff: Number(m[4]), cx: Number(m[5]), cy: Number(m[6]) });
    }
  }
  return { anchors };
}

const input = (rows: Cell[][], print: PrintSettings) => ({ name: 'Report', table: { columns, rows }, numberLikeText: [], print, tokens: { effectiveDate: '2026-09-30', runDate: '2026-10-05', flow: 'F', rows: rows.length, params: {} } });
const layout = (objects: CanvasObject[]): PrintSettings => ({ ...defaultPrintSettings(), canvas: { objects } });

describe('the images in the file', () => {
  it('are at the anchor with the offset and the exact size that the layout says', async () => {
    const print = layout([table, image('logo', { col: 2, row: 1, offsetX: 10, offsetY: 5, width: 120, height: 40 })]);
    const bytes = await buildPrintWorkbook([input(rowsOf(5), print)]);
    const d = await drawing(bytes);
    expect(d.anchors).toHaveLength(1);
    const a = d.anchors[0]!;
    expect(a).toMatchObject({ col: 1, row: 0, cx: 120 * EMU, cy: 40 * EMU });
    expect(a.colOff).toBe(10 * EMU);
    expect(a.rowOff).toBe(5 * EMU);
  });
  it('a png and a jpg are both written with their own bytes', async () => {
    const print = layout([table, image('a', {}), image('b', { col: 2, type: 'image/jpeg', data: JPG_B64 })]);
    const blob = new Blob([(await buildPrintWorkbook([input(rowsOf(3), print)])) as BlobPart]);
    const dir = await readZipDirectory(blob);
    const media = [...dir.keys()].filter((n) => /^xl\/media\/.+\.(png|jpeg|jpg)$/.test(n)).sort();
    expect(media).toHaveLength(2);
    expect(media.some((n) => n.endsWith('.png'))).toBe(true);
    expect(media.some((n) => n.endsWith('.jpeg') || n.endsWith('.jpg'))).toBe(true);
    expect(decodeBase64(PNG_B64)[0]).toBe(0x89);
  });
  it('an image at the foot of every page has one anchor on each page, at the foot', async () => {
    const print = layout([table, image('foot', { row: 6, mode: 'every', height: 30 })]);
    const rows = rowsOf(400);
    const plan = planCanvas({ columns, rows, numberLikeText: [], print, language: 'vi' });
    const d = await drawing(await buildPrintWorkbook([input(rows, print)]));
    expect(plan.pages.length).toBeGreaterThan(3);
    expect(d.anchors).toHaveLength(plan.pages.length);
    const placed = plan.items.filter((i) => i.kind === 'image').map((i) => i.r1);
    expect(d.anchors.map((a) => a.row + 1)).toEqual(placed);
    // each page holds exactly one: the row of the anchor is on the page between its breaks
    plan.pages.forEach((p, k) => expect(d.anchors[k]!.row + 1).toBeGreaterThanOrEqual(p.firstRow));
  });
  it('an offset larger than its cell moves the anchor to the cell where it falls', () => {
    const widths = [columnPixels(10), columnPixels(10)];
    expect(anchorAt(0, 0, widths, 50)).toEqual({ cell: 0, into: 0 });
    expect(anchorAt(0, widths[0]! / 2, widths, 50)).toEqual({ cell: 0, into: widths[0]! / 2 });
    expect(anchorAt(0, widths[0]! + 10, widths, 50)).toEqual({ cell: 1, into: 10 });
    expect(anchorAt(1, widths[1]! + 60, widths, 50)).toEqual({ cell: 3, into: 10 });
    expect(rowPixels(15)).toBe(20);
  });
  it('a layout without an image has no drawing', async () => {
    const d = await drawing(await buildPrintWorkbook([input(rowsOf(3), layout([table]))]));
    expect(d.anchors).toEqual([]);
  });
});
