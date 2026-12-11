/**
 * Reading a table file (SPEC 21.3). No React, no Supabase, no network. The reader returns codes and parameters; the app turns them into
 * text from its catalog. Nothing is saved when there is an error.
 */
import type { Cell, Column, ColumnType } from '../types';
import { MAX_IMPORT_COLUMNS, MAX_IMPORT_ROWS, isRealIsoDate } from '../refimport';
import { MAX_TABLE_FILE_BYTES, TABLE_FILE_FORMAT, TABLE_FILE_VERSION } from './table-file';

export const MAX_READ_ERRORS = 20;
export const MAX_FILE_VERSIONS = 20;
export const MAX_TABLE_NAME = 100;
export const REFUSED_KEYS = ['__proto__', 'constructor', 'prototype'] as const;
const COLUMN_TYPES: readonly ColumnType[] = ['text', 'number', 'date', 'boolean'];

export type ReadErrorCode =
  | 'tooLarge'
  | 'notJson'
  | 'notATableFile'
  | 'newerFormat'
  | 'nameMissing'
  | 'nameTooLong'
  | 'descriptionNotText'
  | 'versionsMissing'
  | 'tooManyVersions'
  | 'versionNotObject'
  | 'dateInvalid'
  | 'dateOrder'
  | 'columnsMissing'
  | 'tooManyColumns'
  | 'columnInvalid'
  | 'columnNameEmpty'
  | 'columnNameRepeated'
  | 'columnTypeUnknown'
  | 'rowsMissing'
  | 'tooManyRows'
  | 'rowNotList'
  | 'rowLength'
  | 'cellInvalid'
  | 'refusedKey';

/** Where in the file a problem is. All numbers start at 1; `version` is the place of the version in the file. */
export interface ReadPosition {
  version?: number;
  row?: number;
  column?: string;
  /** For `notJson`: the character offset of the failure when the engine says it. */
  offset?: number;
  line?: number;
  /** For `refusedKey`: the path of the key. */
  path?: string;
}

export interface ReadError {
  code: ReadErrorCode;
  position: ReadPosition;
  params: Record<string, string | number>;
}

export type ReadWarningCode = 'versionsOverlap' | 'publishedBecomesDraft' | 'linkNotImported';
export interface ReadWarning {
  code: ReadWarningCode;
  params: Record<string, string | number>;
}

export interface ReadVersion {
  /** Its place in the file, from 1. The import numbers the versions from 1 in this order. */
  validFrom: string;
  validTo: string | null;
  columns: Column[];
  rows: Cell[][];
}

export interface ReadTable {
  name: string;
  description: string;
  versions: ReadVersion[];
}

export type ReadResult =
  | { ok: true; table: ReadTable; warnings: ReadWarning[] }
  /** `errors` holds at most 20; `errorCount` is how many the file has (the dialog says "and N more"). */
  | { ok: false; errors: ReadError[]; errorCount: number };

type Json = unknown;
const isObject = (v: Json): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);

class Errors {
  list: ReadError[] = [];
  count = 0;
  add(code: ReadErrorCode, position: ReadPosition = {}, params: Record<string, string | number> = {}): void {
    this.count++;
    if (this.list.length < MAX_READ_ERRORS) this.list.push({ code, position, params });
  }
}

/** The failure of `JSON.parse` as a character offset and a line, when the engine message says where (its wording differs between versions). */
function jsonFailure(text: string, e: unknown): ReadPosition {
  const message = e instanceof Error ? e.message : '';
  const at = /position (\d+)/.exec(message);
  if (at) {
    const offset = Number(at[1]);
    return { offset, line: text.slice(0, offset).split('\n').length };
  }
  const lc = /line (\d+) column (\d+)/.exec(message);
  if (lc) return { line: Number(lc[1]) };
  // V8 (Node 22, Chrome) quotes the failing character with up to 10 characters on each side: find that window in the text to place it.
  const found = /Unexpected token '([\s\S])', (?:\.\.\.)?"([\s\S]*?)"(?:\.\.\.)? is not valid JSON/.exec(message);
  const window = found?.[2];
  const start = window === undefined || window === '' ? -1 : text.indexOf(window);
  if (found && window !== undefined && start >= 0) {
    let offset = -1;
    if (start > 0) offset = start + 10;
    else if (window.length < text.length) offset = window.length - 11;
    else {
      // The window is the whole text: the failure is the first place of the character where the text so far ends in the middle of a value.
      for (let p = 0; p < text.length && offset < 0; p++) {
        if (text[p] !== found[1]) continue;
        try {
          JSON.parse(text.slice(0, p));
        } catch (e2) {
          if (e2 instanceof Error && /end of JSON/.test(e2.message)) offset = p;
        }
      }
    }
    if (offset >= 0) return { offset, line: text.slice(0, offset).split('\n').length };
  }
  return {};
}

function utf8Length(text: string): number {
  return new TextEncoder().encode(text).length;
}

function cellFits(type: ColumnType, v: Json): boolean {
  if (v === null) return true;
  if (type === 'text') return typeof v === 'string';
  if (type === 'number') return typeof v === 'number' && Number.isFinite(v);
  if (type === 'boolean') return typeof v === 'boolean';
  return typeof v === 'string' && isRealIsoDate(v);
}

const shown = (v: Json): string => {
  const s = typeof v === 'string' ? v : JSON.stringify(v) ?? String(v);
  return s.length > 40 ? `${s.slice(0, 40)}...` : s;
};

/** Every object and array of the tree is searched for a refused key, with its path. */
function findRefusedKeys(root: Json, errors: Errors): void {
  const walk = (node: Json, path: string): void => {
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        const child = node[i];
        if (typeof child === 'object' && child !== null) walk(child, `${path}[${i + 1}]`);
      }
    } else if (isObject(node)) {
      for (const key of Object.keys(node)) {
        if ((REFUSED_KEYS as readonly string[]).includes(key)) errors.add('refusedKey', { path }, { key });
        const child = node[key];
        if (typeof child === 'object' && child !== null) walk(child, path === '' ? key : `${path}.${key}`);
      }
    }
  };
  walk(root, '');
}

/** Reads the text of a table file. The checks run in the order of SPEC 21.3; every error found is returned, up to 20. */
export function readRefTableFile(text: string): ReadResult {
  const errors = new Errors();
  const fail = (): ReadResult => ({ ok: false, errors: errors.list, errorCount: errors.count });

  const size = utf8Length(text);
  if (size > MAX_TABLE_FILE_BYTES) {
    errors.add('tooLarge', {}, { size: Math.round(size / 1024 / 1024), max: Math.round(MAX_TABLE_FILE_BYTES / 1024 / 1024) });
    return fail();
  }
  let root: Json;
  try {
    root = JSON.parse(text);
  } catch (e) {
    errors.add('notJson', jsonFailure(text, e));
    return fail();
  }
  if (!isObject(root) || root['format'] !== TABLE_FILE_FORMAT) {
    errors.add('notATableFile');
    return fail();
  }
  const fv = root['formatVersion'];
  if (typeof fv !== 'number' || !Number.isInteger(fv) || fv < 1) {
    errors.add('notATableFile');
    return fail();
  }
  if (fv > TABLE_FILE_VERSION) {
    errors.add('newerFormat', {}, { found: fv, supported: TABLE_FILE_VERSION });
    return fail();
  }

  const name = typeof root['name'] === 'string' ? root['name'].trim() : '';
  if (name === '') errors.add('nameMissing');
  else if (Array.from(name).length > MAX_TABLE_NAME) errors.add('nameTooLong', {}, { max: MAX_TABLE_NAME, n: Array.from(name).length });
  const rawDescription = root['description'];
  if (rawDescription !== undefined && typeof rawDescription !== 'string') errors.add('descriptionNotText');
  const description = typeof rawDescription === 'string' ? rawDescription : '';

  const rawVersions = root['versions'];
  const versions: ReadVersion[] = [];
  const warnings: ReadWarning[] = [];
  if (!Array.isArray(rawVersions) || rawVersions.length === 0) errors.add('versionsMissing');
  else if (rawVersions.length > MAX_FILE_VERSIONS) errors.add('tooManyVersions', {}, { n: rawVersions.length, max: MAX_FILE_VERSIONS });
  else {
    rawVersions.forEach((rv: Json, vi) => {
      const version = vi + 1;
      if (!isObject(rv)) {
        errors.add('versionNotObject', { version });
        return;
      }
      const before = errors.count;
      // The dates.
      const from = rv['validFrom'];
      const to = rv['validTo'];
      const fromOk = typeof from === 'string' && isRealIsoDate(from);
      const toOk = to === null || to === undefined || (typeof to === 'string' && isRealIsoDate(to));
      if (!fromOk) errors.add('dateInvalid', { version }, { field: 'validFrom', value: shown(from) });
      if (!toOk) errors.add('dateInvalid', { version }, { field: 'validTo', value: shown(to) });
      if (fromOk && toOk && typeof to === 'string' && to < (from as string)) errors.add('dateOrder', { version }, { from: from as string, to });

      // The columns.
      const rawColumns = rv['columns'];
      const columns: Column[] = [];
      let columnsOk = false;
      if (!Array.isArray(rawColumns) || rawColumns.length === 0) errors.add('columnsMissing', { version });
      else if (rawColumns.length > MAX_IMPORT_COLUMNS) errors.add('tooManyColumns', { version }, { n: rawColumns.length, max: MAX_IMPORT_COLUMNS });
      else {
        columnsOk = true;
        const first = new Map<string, number>();
        rawColumns.forEach((rc: Json, ci) => {
          if (!isObject(rc)) {
            errors.add('columnInvalid', { version }, { n: ci + 1 });
            columnsOk = false;
            return;
          }
          const cname = typeof rc['name'] === 'string' ? rc['name'].trim() : '';
          const ctype = rc['type'];
          let ok = true;
          if (cname === '') {
            errors.add('columnNameEmpty', { version }, { n: ci + 1 });
            ok = false;
          } else {
            const key = cname.toLowerCase();
            const at = first.get(key);
            if (at === undefined) first.set(key, ci + 1);
            else {
              errors.add('columnNameRepeated', { version }, { name: cname, first: at, second: ci + 1 });
              ok = false;
            }
          }
          if (typeof ctype !== 'string' || !(COLUMN_TYPES as readonly string[]).includes(ctype)) {
            errors.add('columnTypeUnknown', { version, column: cname }, { n: ci + 1, type: shown(ctype) });
            ok = false;
          }
          if (ok) columns.push({ name: cname, type: ctype as ColumnType });
          else columnsOk = false;
        });
      }

      // The rows.
      const rawRows = rv['rows'];
      const rows: Cell[][] = [];
      if (!Array.isArray(rawRows)) errors.add('rowsMissing', { version });
      else if (rawRows.length > MAX_IMPORT_ROWS) errors.add('tooManyRows', { version }, { n: rawRows.length, max: MAX_IMPORT_ROWS });
      else if (columnsOk) {
        rawRows.forEach((rr: Json, ri) => {
          if (!Array.isArray(rr)) {
            errors.add('rowNotList', { version, row: ri + 1 });
            return;
          }
          if (rr.length !== columns.length) {
            errors.add('rowLength', { version, row: ri + 1 }, { n: rr.length, expected: columns.length });
            return;
          }
          let rowOk = true;
          for (let c = 0; c < columns.length; c++) {
            const col = columns[c]!;
            if (!cellFits(col.type, rr[c])) {
              errors.add('cellInvalid', { version, row: ri + 1, column: col.name }, { type: col.type, value: shown(rr[c]) });
              rowOk = false;
            }
          }
          if (rowOk) rows.push(rr as Cell[]);
        });
      }

      if (errors.count === before && fromOk && toOk) {
        versions.push({ validFrom: from as string, validTo: typeof to === 'string' ? to : null, columns, rows });
        if (rv['status'] === 'published') warnings.push({ code: 'publishedBecomesDraft', params: { version } });
      }
    });
  }

  findRefusedKeys(root, errors);
  if (errors.count > 0) return fail();

  // Warnings: two versions whose days overlap (an open end runs on without end).
  for (let a = 0; a < versions.length; a++) {
    for (let b = a + 1; b < versions.length; b++) {
      const x = versions[a]!;
      const y = versions[b]!;
      const xEnd = x.validTo ?? '9999-12-31';
      const yEnd = y.validTo ?? '9999-12-31';
      if (x.validFrom <= yEnd && y.validFrom <= xEnd) warnings.push({ code: 'versionsOverlap', params: { a: a + 1, b: b + 1 } });
    }
  }
  if (Object.prototype.hasOwnProperty.call(root, 'link')) warnings.push({ code: 'linkNotImported', params: {} });
  return { ok: true, table: { name, description, versions }, warnings };
}
