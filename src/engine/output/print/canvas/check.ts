// The check of `print.canvas` (SPEC 22.2 items 4 and 5): reads the raw setting, gives the layout with its defaults, or every problem with its position.
// The rules of where a mode meets the table are those of D189 (the editor moves an object; the reader refuses it). No React, no ExcelJS.
import { ALIGNS, MAX_LINE_LENGTH, MAX_SIGNERS, SIZES, DEFAULT_SIGNER_LINE } from '../settings';
import type { PrintSigner } from '../settings';
import { SIGN_SPACE_ROWS } from '../signature-rows';
import { decodeBase64, imageProblem } from './image';
import { CANVAS_LIMITS, IMAGE_TYPES, OBJECT_KINDS, PAGE_MODES } from './types';
import type { CanvasObject, CanvasProblem, CanvasSignatures, CanvasText, PrintCanvas } from './types';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const ID = /^[A-Za-z0-9_-]+$/;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

/** The size of a base64 text in bytes. */
export function base64Bytes(data: string): number {
  const pad = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((data.length * 3) / 4) - pad);
}

class Reader {
  readonly problems: CanvasProblem[] = [];
  constructor(readonly path: string) {}
  add(field: string, message: string): void {
    this.problems.push({ path: field === '' ? this.path : `${this.path}.${field}`, message });
  }
  /** Keys that the object may not have. */
  unknown(raw: Record<string, unknown>, allowed: readonly string[]): void {
    for (const k of Object.keys(raw)) if (!allowed.includes(k)) this.add(k, `"${k}" is not a setting of this object. Remove it.`);
  }
  int(raw: Record<string, unknown>, field: string, min: number, max: number, fallback?: number): number {
    const v = raw[field] ?? fallback;
    if (typeof v !== 'number' || !Number.isInteger(v)) {
      this.add(field, `must be a whole number from ${min} to ${max}. Set it.`);
      return min;
    }
    if (v < min || v > max) {
      this.add(field, `is ${v}; use a number from ${min} to ${max}.`);
      return Math.min(max, Math.max(min, v));
    }
    return v;
  }
  flag(raw: Record<string, unknown>, field: string, fallback: boolean): boolean {
    const v = raw[field] ?? fallback;
    if (typeof v !== 'boolean') {
      this.add(field, 'must be true or false.');
      return fallback;
    }
    return v;
  }
  choice<T extends string>(raw: Record<string, unknown>, field: string, list: readonly T[], fallback: T | undefined): T {
    const v = raw[field] ?? fallback;
    if (!(list as readonly unknown[]).includes(v)) {
      this.add(field, `is ${JSON.stringify(v)}; use one of ${list.join(', ')}.`);
      return fallback ?? list[0]!;
    }
    return v as T;
  }
  text(raw: Record<string, unknown>, field: string, fallback = '', max = MAX_LINE_LENGTH): string {
    const v = raw[field] ?? fallback;
    if (typeof v !== 'string') {
      this.add(field, 'must be a text.');
      return fallback;
    }
    if (v.length > max) {
      this.add(field, `has ${v.length} characters; the longest is ${max}. Shorten it.`);
      return v.slice(0, max);
    }
    return v;
  }
}

const RANGE_KEYS = ['col', 'cols', 'row', 'rows'] as const;

function range(r: Reader, raw: Record<string, unknown>): { col: number; cols: number; row: number; rows: number } {
  const col = r.int(raw, 'col', 1, CANVAS_LIMITS.columns);
  const cols = r.int(raw, 'cols', 1, CANVAS_LIMITS.columns);
  const row = r.int(raw, 'row', 1, CANVAS_LIMITS.rows);
  const rows = r.int(raw, 'rows', 1, CANVAS_LIMITS.rows);
  if (col + cols - 1 > CANVAS_LIMITS.columns) r.add('cols', `ends at column ${col + cols - 1}; the last column is ${CANVAS_LIMITS.columns}. Make the object narrower.`);
  if (row + rows - 1 > CANVAS_LIMITS.rows) r.add('rows', `ends at row ${row + rows - 1}; the last row is ${CANVAS_LIMITS.rows}. Make the object shorter.`);
  return { col, cols, row, rows };
}

function signers(r: Reader, raw: Record<string, unknown>): PrintSigner[] {
  const list = raw.signers;
  if (!Array.isArray(list) || list.length === 0) {
    r.add('signers', 'must be a list with at least one signer. Add a signer, or remove the object.');
    return [];
  }
  if (list.length > MAX_SIGNERS) r.add('signers', `has ${list.length} signers; at most ${MAX_SIGNERS}. Remove ${list.length - MAX_SIGNERS}.`);
  return list.slice(0, MAX_SIGNERS).map((s, i): PrintSigner => {
    const sub = new Reader(`${r.path}.signers[${i}]`);
    if (!isRecord(s)) {
      r.problems.push({ path: sub.path, message: 'must be an object with a title, a line and a name.' });
      return { title: '', line: DEFAULT_SIGNER_LINE, name: '' };
    }
    sub.unknown(s, ['title', 'line', 'name']);
    const out = { title: sub.text(s, 'title'), line: sub.text(s, 'line', DEFAULT_SIGNER_LINE), name: sub.text(s, 'name') };
    r.problems.push(...sub.problems);
    return out;
  });
}

function readObject(raw: unknown, i: number): { object: CanvasObject | null; problems: CanvasProblem[] } {
  const path = `objects[${i}]`;
  const r = new Reader(path);
  if (!isRecord(raw)) return { object: null, problems: [{ path, message: 'must be an object. Remove it or give it a kind.' }] };
  const kind = r.choice(raw, 'kind', OBJECT_KINDS, undefined);
  const id = raw.id;
  if (typeof id !== 'string' || id === '' || id.length > CANVAS_LIMITS.idLength || !ID.test(id)) r.add('id', `must be 1 to ${CANVAS_LIMITS.idLength} letters, digits, "-" or "_".`);
  const idText = typeof id === 'string' ? id : '';
  let object: CanvasObject | null = null;
  switch (kind) {
    case 'text': {
      r.unknown(raw, ['id', 'kind', 'mode', ...RANGE_KEYS, 'text', 'align', 'bold', 'size']);
      const mode = r.choice(raw, 'mode', PAGE_MODES, undefined);
      const rg = range(r, raw);
      object = { id: idText, kind, mode, ...rg, text: r.text(raw, 'text'), align: r.choice(raw, 'align', ALIGNS, 'left'), bold: r.flag(raw, 'bold', false), size: r.choice(raw, 'size', SIZES, 'normal') };
      break;
    }
    case 'table': {
      r.unknown(raw, ['id', 'kind', 'mode', 'col', 'row', 'repeatHeader']);
      r.choice(raw, 'mode', ['first'] as const, 'first');
      object = { id: idText, kind, mode: 'first', col: r.int(raw, 'col', 1, CANVAS_LIMITS.columns, 1), row: r.int(raw, 'row', 1, CANVAS_LIMITS.rows), repeatHeader: r.flag(raw, 'repeatHeader', true) };
      break;
    }
    case 'signatures': {
      r.unknown(raw, ['id', 'kind', 'mode', ...RANGE_KEYS, 'signers']);
      const mode = r.choice(raw, 'mode', PAGE_MODES, undefined);
      const rg = range(r, raw);
      const list = signers(r, raw);
      if (list.length > rg.cols) r.add('cols', `has ${rg.cols} columns for ${list.length} signers; each signer needs a column. Make the object wider, or remove a signer.`);
      const need = 2 + SIGN_SPACE_ROWS + (list.some((s) => s.name.trim() !== '') ? 1 : 0);
      if (rg.rows < need) r.add('rows', `has ${rg.rows} rows; the signatures need ${need} (the title, the line, the space to sign${need > 6 ? ' and the name' : ''}). Make the object taller.`);
      object = { id: idText, kind, mode, ...rg, signers: list };
      break;
    }
    case 'pageNumbers': {
      r.unknown(raw, ['id', 'kind', 'mode', 'align']);
      object = { id: idText, kind, mode: r.choice(raw, 'mode', PAGE_MODES, undefined), align: r.choice(raw, 'align', ALIGNS, 'center') };
      break;
    }
    case 'image': {
      r.unknown(raw, ['id', 'kind', 'mode', 'col', 'row', 'offsetX', 'offsetY', 'width', 'height', 'keepShape', 'alt', 'type', 'data']);
      const mode = r.choice(raw, 'mode', PAGE_MODES, undefined);
      const data = raw.data;
      const type = r.choice(raw, 'type', IMAGE_TYPES, undefined);
      let text = '';
      if (typeof data !== 'string' || data === '') r.add('data', 'must hold the file as base64 text. Choose the image again.');
      else if (!BASE64.test(data) || data.length % 4 !== 0) r.add('data', 'is not base64 text. Choose the image again.');
      else if (base64Bytes(data) > CANVAS_LIMITS.imageBytes) r.add('data', `is ${Math.ceil(base64Bytes(data) / 1024)} KB; the largest image is ${CANVAS_LIMITS.imageBytes / 1024} KB. Choose a smaller picture, or save it with less quality.`);
      else {
        const problem = imageProblem(decodeBase64(data), type);
        if (problem === null) text = data;
        else r.add('data', problem);
      }
      object = {
        id: idText,
        kind,
        mode,
        col: r.int(raw, 'col', 1, CANVAS_LIMITS.columns),
        row: r.int(raw, 'row', 1, CANVAS_LIMITS.rows),
        offsetX: r.int(raw, 'offsetX', 0, CANVAS_LIMITS.imagePixels, 0),
        offsetY: r.int(raw, 'offsetY', 0, CANVAS_LIMITS.imagePixels, 0),
        width: r.int(raw, 'width', 1, CANVAS_LIMITS.imagePixels),
        height: r.int(raw, 'height', 1, CANVAS_LIMITS.imagePixels),
        keepShape: r.flag(raw, 'keepShape', true),
        alt: r.text(raw, 'alt'),
        type,
        data: text,
      };
      break;
    }
    default:
      break;
  }
  return { object, problems: r.problems };
}

const rowsOf = (o: CanvasObject): { from: number; to: number } | null => (o.kind === 'text' || o.kind === 'signatures' ? { from: o.row, to: o.row + o.rows - 1 } : null);

/** The rules where an object meets the table, the page modes and the other objects (SPEC 22.2 item 5, 22.4, D189). Only on objects that read cleanly. */
function placement(objects: CanvasObject[], indexes: number[], problems: CanvasProblem[]): void {
  const table = objects.find((o) => o.kind === 'table');
  if (!table || table.kind !== 'table') return;
  const T = table.row;
  const at = (o: CanvasObject): string => `objects[${indexes[objects.indexOf(o)]}]`;
  const grid = objects.filter((o): o is CanvasText | CanvasSignatures => o.kind === 'text' || o.kind === 'signatures');
  const bandTop = Math.min(Infinity, ...grid.filter((o) => o.row < T && o.mode === 'every').map((o) => o.row));
  for (const o of objects) {
    if (o.kind === 'table' || o.kind === 'pageNumbers') continue;
    const span = rowsOf(o);
    if (o.kind === 'image' ? o.row === T : span !== null && span.from <= T && span.to >= T) {
      problems.push({ path: `${at(o)}.row`, message: `covers the first row of the table (row ${T}). Move the object above row ${T} or below it.` });
      continue;
    }
    if (o.row < T && (o.mode === 'last' || o.mode === 'follows')) problems.push({ path: `${at(o)}.mode`, message: `is "${o.mode}", but the object is above the table. Move it below the table, or use "first" or "every".` });
    else if (o.row < T && o.kind === 'image' && o.mode === 'every') problems.push({ path: `${at(o)}.mode`, message: 'is "every" for an image above the table, which a printed file does not repeat. Use "first", or move the image below the table.' });
    else if (o.row < T && o.mode === 'first' && span !== null && span.to >= bandTop) problems.push({ path: `${at(o)}.row`, message: `is inside the rows that repeat on every page (from row ${bandTop}). Move the object above row ${bandTop}, or below the table.` });
  }
  // Two objects may not hold the same cell. An image is exempt, and so is the page numbers (a footer, not a cell).
  for (let a = 0; a < grid.length; a++) {
    for (let b = a + 1; b < grid.length; b++) {
      const p = grid[a]!;
      const q = grid[b]!;
      if (p.col <= q.col + q.cols - 1 && q.col <= p.col + p.cols - 1 && p.row <= q.row + q.rows - 1 && q.row <= p.row + p.rows - 1) {
        problems.push({ path: `${at(q)}`, message: `holds a cell of "${p.id}" (${at(p)}). Move one of them.` });
      }
    }
  }
}

/** Reads `print.canvas`. The layout is null when a problem was found; every problem is listed with its position. */
export function checkCanvas(raw: unknown): { canvas: PrintCanvas | null; problems: CanvasProblem[] } {
  if (!isRecord(raw)) return { canvas: null, problems: [{ path: '', message: 'The canvas must be an object with a list of objects. Use Reset layout, or give it an "objects" list.' }] };
  const problems: CanvasProblem[] = [];
  for (const k of Object.keys(raw)) if (k !== 'objects') problems.push({ path: k, message: `"${k}" is not a setting of the canvas. Remove it.` });
  const list = raw.objects;
  if (!Array.isArray(list)) return { canvas: null, problems: [...problems, { path: 'objects', message: 'must be a list. Use Reset layout, or give it a list.' }] };
  if (list.length > CANVAS_LIMITS.objects) problems.push({ path: 'objects', message: `has ${list.length} objects; at most ${CANVAS_LIMITS.objects}. Remove ${list.length - CANVAS_LIMITS.objects}.` });
  const objects: CanvasObject[] = [];
  const indexes: number[] = [];
  list.slice(0, CANVAS_LIMITS.objects).forEach((item, i) => {
    const read = readObject(item, i);
    problems.push(...read.problems);
    if (read.object && read.problems.length === 0) {
      objects.push(read.object);
      indexes.push(i);
    }
  });
  const seen = new Map<string, number>();
  objects.forEach((o, k) => {
    const first = seen.get(o.id);
    if (first !== undefined) problems.push({ path: `objects[${indexes[k]}].id`, message: `"${o.id}" is the id of objects[${indexes[first]}] too. Give each object its own id.` });
    else seen.set(o.id, k);
  });
  const tables = objects.filter((o) => o.kind === 'table');
  if (problems.length === 0 || list.every((it) => isRecord(it))) {
    if (tables.length === 0 && !list.some((it) => isRecord(it) && it.kind === 'table')) problems.push({ path: 'objects', message: 'has no table. Add the table of the sheet, or use Reset layout.' });
    if (tables.length > 1) problems.push({ path: `objects[${indexes[objects.indexOf(tables[1]!)]}]`, message: 'is a second table. A sheet has one table; remove it.' });
  }
  const modes = new Map<string, number>();
  objects.forEach((o, k) => {
    if (o.kind !== 'pageNumbers') return;
    const first = modes.get(o.mode);
    if (first !== undefined) problems.push({ path: `objects[${indexes[k]}].mode`, message: `is "${o.mode}", as the page numbers of objects[${indexes[first]}]. A sheet has one page numbers object for each mode.` });
    else modes.set(o.mode, k);
  });
  const images = objects.filter((o) => o.kind === 'image');
  if (images.length > CANVAS_LIMITS.imagesPerSheet) {
    problems.push({ path: `objects[${indexes[objects.indexOf(images[CANVAS_LIMITS.imagesPerSheet]!)]}]`, message: `is image number ${CANVAS_LIMITS.imagesPerSheet + 1}; a sheet holds ${CANVAS_LIMITS.imagesPerSheet}. Remove it.` });
  }
  if (problems.length === 0) placement(objects, indexes, problems);
  return problems.length === 0 ? { canvas: { objects }, problems } : { canvas: null, problems };
}

/** The images of a layout. */
export const canvasImageCount = (canvas: PrintCanvas): number => canvas.objects.filter((o) => o.kind === 'image').length;
