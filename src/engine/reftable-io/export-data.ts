/** Writing the rows of one reference table version as csv text, and the names of the files (SPEC 21.1). No React, no Supabase, no network. */
import type { Cell, Column } from '../types';

/** The byte order mark that tells Excel the file is UTF-8. */
export const BOM = '﻿';
/** csv line end. CRLF is what Excel writes and every reader takes (decision D185). */
export const CSV_EOL = '\r\n';
export const MAX_FILE_NAME = 80;

/**
 * A number as plain digits that the Phase 5 reader accepts: it takes no exponent, so `1e21` and `1e-7` are written out in full.
 */
export function numberText(n: number): string {
  const s = String(n);
  const m = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(s);
  if (!m) return s;
  const [, sign, int, frac = '', expText] = m;
  const exp = Number(expText);
  const digits = `${int}${frac}`;
  const point = int!.length + exp; // where the decimal point falls in `digits`
  if (point <= 0) return `${sign}0.${'0'.repeat(-point)}${digits}`;
  if (point >= digits.length) return `${sign}${digits}${'0'.repeat(point - digits.length)}`;
  return `${sign}${digits.slice(0, point)}.${digits.slice(point)}`;
}

/** One cell as csv text, before quoting: empty for a missing cell, `true` or `false`, plain digits, the text as it is. */
export function cellText(cell: Cell | undefined): string {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'boolean') return cell ? 'true' : 'false';
  if (typeof cell === 'number') return numberText(cell);
  return cell;
}

/** A field in double quotes when it holds a comma, a quote or a line break (a quote is doubled). */
export function csvField(text: string): string {
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** The csv text of one version: a header row with the column names, then the rows, each line ended by CRLF. The text starts with the byte order mark. */
export function csvText(columns: readonly Column[], rows: readonly (readonly Cell[])[]): string {
  const lines: string[] = [columns.map((c) => csvField(c.name)).join(',')];
  for (const row of rows) lines.push(columns.map((_, i) => csvField(cellText(row[i]))).join(','));
  return `${BOM}${lines.join(CSV_EOL)}${CSV_EOL}`;
}

/** The bytes of the csv file (UTF-8). The same input gives the same bytes. */
export function csvBytes(columns: readonly Column[], rows: readonly (readonly Cell[])[]): Uint8Array {
  return new TextEncoder().encode(csvText(columns, rows));
}

/**
 * A file name from the name of a table: the characters that a file system refuses become `-`, control characters go, and the base is cut
 * to 80 characters. A name with nothing left is `table`.
 */
export function safeFileBase(name: string): string {
  const cleaned = name
    // eslint-disable-next-line no-control-regex -- control characters are exactly what a file name must not hold
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  const cut = Array.from(cleaned).slice(0, MAX_FILE_NAME).join('').trim();
  return cut === '' ? 'table' : cut;
}

/** `<table name>-v<n>.xlsx` or `.csv`. */
export function versionFileName(tableName: string, versionNo: number, kind: 'xlsx' | 'csv'): string {
  return `${safeFileBase(tableName)}-v${versionNo}.${kind}`;
}

/** `<table name>.reftable.json`. */
export function tableFileName(tableName: string): string {
  return `${safeFileBase(tableName)}.reftable.json`;
}
