// A layout of Phase 9 (the header lines, the date line, the signers and the page numbers) as the objects of a canvas (SPEC 22.3, D182). The editor opens an old
// layout through this function, and the layout becomes a canvas layout only when the person applies and saves. The plan of the converted layout is the plan of
// the old one (a test holds that, for generated layouts), except for what a canvas does not have: the italic of the date line, and the choice not to fit the
// columns to the width (D191). No React, no ExcelJS.
import { SIGN_SPACE_ROWS } from '../signature-rows';
import type { PrintSettings } from '../settings';
import type { CanvasObject, PrintCanvas } from './types';

/** The canvas of a layout of Phase 9. `tableColumns` is the number of columns of the table (the header lines span them). */
export function canvasFromPhase9(print: PrintSettings, tableColumns: number): PrintCanvas {
  const objects: CanvasObject[] = [];
  const lines = print.header.length;
  const columns = Math.max(1, tableColumns);
  print.header.forEach((l, i) => objects.push({ id: `header-${i + 1}`, kind: 'text', mode: 'first', col: 1, cols: columns, row: i + 1, rows: 1, text: l.text, align: l.align, bold: l.bold, size: l.size }));
  // The header lines, a blank row, then the table: its first row is the row after the blank one.
  const tableRow = lines === 0 ? 1 : lines + 2;
  objects.push({ id: 'table', kind: 'table', mode: 'first', col: 1, row: tableRow, repeatHeader: print.repeatHeader });
  if (print.signers.length > 0) {
    const blockColumns = Math.max(columns, print.signers.length);
    // The block is one blank row under the last row of the table; the date line is the first row of it, and the signers follow it.
    let row = tableRow + 2;
    if (print.dateLine.trim() !== '') {
      objects.push({ id: 'date-line', kind: 'text', mode: 'follows', col: 1, cols: blockColumns, row, rows: 1, text: print.dateLine, align: 'right', bold: false, size: 'normal' });
      row += 1;
    }
    const hasName = print.signers.some((s) => s.name.trim() !== '');
    objects.push({ id: 'signatures', kind: 'signatures', mode: 'follows', col: 1, cols: blockColumns, row, rows: 2 + SIGN_SPACE_ROWS + (hasName ? 1 : 0), signers: print.signers.map((s) => ({ ...s })) });
  }
  if (print.pageNumbers) objects.push({ id: 'page-numbers', kind: 'pageNumbers', mode: 'every', align: 'center' });
  return { objects };
}
