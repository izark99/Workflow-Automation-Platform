import type { NodeType } from '../../../engine/flow/types';
import { translate } from '../../i18n';
import type { MessageKey } from '../../i18n';

/** The catalog key of the label that the form of each step shows for a setting that can take a parameter. */
export const SETTING_LABEL_KEYS: Readonly<Partial<Record<NodeType, Readonly<Record<string, MessageKey>>>>> = {
  input_file: { sheet: 'builder.form.input.sheet', headerRow: 'builder.form.input.headerRow', skipRows: 'builder.form.input.skipRows', rowNumberColumn: 'builder.form.input.rowNumberColumn', firstColumn: 'builder.form.input.firstColumn', lastColumn: 'builder.form.input.lastColumn' },
  formula_column: { name: 'builder.formula.name' },
  lookup_join: { onNoMatch: 'builder.join.onNoMatch' },
  unpivot: { nameColumn: 'builder.reshape.nameColumn', valueColumn: 'builder.reshape.valueColumn', skipBlank: 'builder.reshape.skipBlank' },
  pivot: { aggregation: 'builder.reshape.aggregation', fill: 'builder.reshape.fill', namePrefix: 'builder.reshape.prefix', nameSuffix: 'builder.reshape.suffix', nameCase: 'builder.reshape.nameCase' },
  append: { match: 'builder.append.match' },
  output: { file: 'builder.output.file', format: 'builder.output.format', sheet: 'builder.output.sheet' },
  dedupe: { keep: 'builder.dedupe.keep' },
  top_n: { n: 'builder.topN.n', order: 'builder.topN.order' },
  split_column: { cut: 'builder.split.cut', separator: 'builder.split.separator', rest: 'builder.split.rest', trim: 'builder.split.trim', keepOriginal: 'builder.split.keepOriginal' },
  clean_text: { trim: 'builder.clean.trim', collapse: 'builder.clean.collapse', nonPrinting: 'builder.clean.nonPrinting', removeMarks: 'builder.clean.removeMarks', caseMode: 'builder.clean.caseMode', target: 'builder.clean.target', suffix: 'builder.clean.suffix' },
  check: { stop: 'builder.check.stop' },
};

const PRINT_ROW_KEYS: Readonly<Record<string, MessageKey>> = {
  'header.text': 'builder.print.lineText',
  'signers.title': 'builder.print.signerTitle',
  'signers.line': 'builder.print.signerLine',
  'signers.name': 'builder.print.signerName',
};

/** The label of a field of the print layout: "Date line", or "Header line 2" (the field of a row is named with its number). */
function printLabel(path: string): string | undefined {
  const parts = path.split('.');
  if (parts.length === 2) return parts[1] === 'dateLine' ? translate('builder.print.dateLine') : undefined;
  const key = PRINT_ROW_KEYS[`${parts[1]}.${parts[3]}`];
  return key ? translate('common.numbered', { label: translate(key), n: Number(parts[2]) + 1 }) : undefined;
}

/** The label of a setting, in the current language; the setting's own name when it has none. */
export function settingLabel(type: NodeType, name: string): string {
  // A field of a sheet of an Output step: `sheets.1.name` is "Sheet name 2", and `sheets.0.print.dateLine` is the field of the layout of sheet 1.
  const sheet = type === 'output' ? /^sheets\.(\d+)\.(.+)$/.exec(name) : null;
  if (sheet) {
    const n = Number(sheet[1]) + 1;
    const inner = sheet[2]!.startsWith('print.') ? (printLabel(sheet[2]!) ?? sheet[2]!) : sheet[2] === 'name' ? translate('builder.output.sheet') : sheet[2]!;
    return translate('builder.sheets.fieldOf', { field: inner, n });
  }
  if (type === 'output' && name.startsWith('print.')) return printLabel(name) ?? name;
  const key = SETTING_LABEL_KEYS[type]?.[name];
  return key ? translate(key) : name;
}
