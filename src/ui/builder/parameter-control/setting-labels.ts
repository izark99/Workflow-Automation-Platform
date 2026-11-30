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

const PRINT_LABEL_KEYS: Readonly<Record<string, MessageKey>> = {
  enabled: 'builder.print.title',
  paper: 'builder.print.paper',
  orientation: 'builder.print.orientation',
  margins: 'builder.print.margins',
  fitWidth: 'builder.print.fitWidth',
  repeatHeader: 'builder.print.repeatHeader',
  pageNumbers: 'builder.print.pageNumbers',
  dateLine: 'builder.print.dateLine',
};
const PRINT_ROW_KEYS: Readonly<Record<string, MessageKey>> = {
  'header.text': 'builder.print.lineText',
  'header.align': 'builder.print.align',
  'header.bold': 'builder.print.bold',
  'header.size': 'builder.print.size',
  'signers.title': 'builder.print.signerTitle',
  'signers.line': 'builder.print.signerLine',
  'signers.name': 'builder.print.signerName',
};

/** The label of a field of the print layout: "Paper", or "Header line 2" (the field of a row is named with its number). */
function printLabel(path: string): string | undefined {
  const parts = path.split('.');
  if (parts.length === 2) {
    const key = PRINT_LABEL_KEYS[parts[1]!];
    return key ? translate(key) : undefined;
  }
  const key = PRINT_ROW_KEYS[`${parts[1]}.${parts[3]}`];
  return key ? translate('common.numbered', { label: translate(key), n: Number(parts[2]) + 1 }) : undefined;
}

/** The label of a setting, in the current language; the setting's own name when it has none. */
export function settingLabel(type: NodeType, name: string): string {
  if (type === 'output' && name.startsWith('print.')) return printLabel(name) ?? name;
  const key = SETTING_LABEL_KEYS[type]?.[name];
  return key ? translate(key) : name;
}
