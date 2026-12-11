// The pure part of the "Print layout" group of the Output form (SPEC 16.1, DESIGN "Print layout"). No React.
//
// The group edits the layout as it is stored: an object whose fields hold a value or, where a field takes a parameter, a binding `{ "$param": "key" }`
// (SPEC 13.3). The group is drawn from `displayPrint`, the layout with each binding replaced by the placeholder of its field, so that it checks
// and shows itself as with a fixed value; the edits are made on the stored object, so that a binding stays with its field when a line is removed.
import { withBindingPlaceholders } from '../../../engine/flow/bindable';
import { isParamBinding } from '../../../engine/flow/bindings';
import { ALIGNS, DEFAULT_SIGNER_LINE, MARGINS, MAX_HEADER_LINES, MAX_LINE_LENGTH, MAX_SIGNERS, ORIENTATIONS, PAPERS, SIZES, defaultPrintSettings, newHeaderLine, newSigner } from '../../../engine/output/print/settings';
import type { PrintLine, PrintSettings, PrintSigner } from '../../../engine/output/print/settings';
import { PRINT_TOKENS, tokensIn } from '../../../engine/output/print/tokens';
import { translate } from '../../i18n';

export { MAX_HEADER_LINES, MAX_LINE_LENGTH, MAX_SIGNERS };

export type RawPrint = Record<string, unknown>;

/** The layout of the step as the form holds it: null when the step never had one. A layout that is switched off is kept. */
export type PrintValue = RawPrint | null;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const rows = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isRecord) : []);

/** The form value of the stored `print` setting: a copy of the stored object. */
export const printFromSettings = (raw: unknown): PrintValue => (isRecord(raw) ? structuredClone(raw) : null);

const pick = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => ((list as readonly unknown[]).includes(v) ? (v as T) : fallback);
const flag = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

/**
 * The layout as the group shows it: each binding replaced by the placeholder of its field, then read leniently, field by field, with the
 * default for a value that does not read. The group never hides because a text is too long or a line is missing a signer: it shows the
 * error under the field, and the form does not save the layout (the engine checks the stored one with `parsePrintSettings`).
 */
export function displayPrint(raw: PrintValue): PrintSettings | null {
  if (raw === null) return null;
  const ph = withBindingPlaceholders({ nodes: [{ type: 'output' as const, settings: { print: raw } }] }).nodes[0]!.settings.print as Record<string, unknown>;
  const d = defaultPrintSettings();
  return {
    enabled: flag(ph.enabled, d.enabled),
    paper: pick(ph.paper, PAPERS, d.paper),
    orientation: pick(ph.orientation, ORIENTATIONS, d.orientation),
    margins: pick(ph.margins, MARGINS, d.margins),
    fitWidth: flag(ph.fitWidth, d.fitWidth),
    repeatHeader: flag(ph.repeatHeader, d.repeatHeader),
    pageNumbers: flag(ph.pageNumbers, d.pageNumbers),
    header: rows(ph.header).map((l): PrintLine => ({ text: str(l.text), align: pick(l.align, ALIGNS, 'left'), bold: flag(l.bold, false), size: pick(l.size, SIZES, 'normal') })),
    dateLine: str(ph.dateLine),
    signers: rows(ph.signers).map((s): PrintSigner => ({ title: str(s.title), line: str(s.line, DEFAULT_SIGNER_LINE), name: str(s.name) })),
  };
}

/** The switch: on starts from the defaults, or from the settings that were kept; off keeps the settings. */
export function switchPrint(value: PrintValue, on: boolean): PrintValue {
  if (on) return { ...(value ?? { ...defaultPrintSettings() }), enabled: true };
  return value ? { ...value, enabled: false } : null;
}

/** The first line added is centred, bold and large; the next ones are plain. */
export function addHeaderLine(p: RawPrint): RawPrint {
  const header = rows(p.header);
  if (header.length >= MAX_HEADER_LINES) return p;
  return { ...p, header: [...header, { ...newHeaderLine(header.length === 0) }] };
}

export function addSigner(p: RawPrint): RawPrint {
  const signers = rows(p.signers);
  if (signers.length >= MAX_SIGNERS) return p;
  return { ...p, signers: [...signers, { ...newSigner() }] };
}

export const setField = (p: RawPrint, key: string, value: unknown): RawPrint => ({ ...p, [key]: value });
export const patchLine = (p: RawPrint, i: number, change: Partial<PrintLine>): RawPrint => ({ ...p, header: rows(p.header).map((l, j) => (j === i ? { ...l, ...change } : l)) });
export const patchSigner = (p: RawPrint, i: number, change: Partial<PrintSigner>): RawPrint => ({ ...p, signers: rows(p.signers).map((s, j) => (j === i ? { ...s, ...change } : s)) });
export const removeLine = (p: RawPrint, i: number): RawPrint => ({ ...p, header: rows(p.header).filter((_, j) => j !== i) });
export const removeSigner = (p: RawPrint, i: number): RawPrint => ({ ...p, signers: rows(p.signers).filter((_, j) => j !== i) });

/** The tokens that can be typed, for the info button. */
export const tokenList = (): string => [...PRINT_TOKENS.map((t) => `{${t}}`), '{param:key}'].join('  ');

/** Is this field of the stored layout bound to a parameter? */
export const isBound = (v: unknown): boolean => isParamBinding(v);

export interface SignerErrors {
  title?: string;
  line?: string;
  name?: string;
}
export interface PrintErrors {
  header: (string | undefined)[];
  dateLine?: string;
  signers: SignerErrors[];
}

/** What is wrong with one text: too long, a token that does not exist, a parameter that the flow does not have. */
export function textError(text: string, parameterKeys: readonly string[]): string | undefined {
  if (text.length > MAX_LINE_LENGTH) return translate('builder.print.error.tooLong', { n: text.length, max: MAX_LINE_LENGTH });
  for (const token of tokensIn(text)) {
    if (token.startsWith('param:')) {
      const key = token.slice(6);
      if (!parameterKeys.includes(key)) return translate('builder.print.error.param', { token: `{${token}}`, key });
    } else if (!(PRINT_TOKENS as readonly string[]).includes(token)) {
      return translate('builder.print.error.token', { token: `{${token}}`, tokens: tokenList() });
    }
  }
  return undefined;
}

export function printErrors(p: PrintSettings, parameterKeys: readonly string[]): PrintErrors {
  return {
    header: p.header.map((l) => textError(l.text, parameterKeys)),
    dateLine: textError(p.dateLine, parameterKeys) ?? (p.dateLine.trim() !== '' && p.signers.length === 0 ? translate('builder.print.error.dateNoSigner') : undefined),
    signers: p.signers.map((s) => ({ title: textError(s.title, parameterKeys), line: textError(s.line, parameterKeys), name: textError(s.name, parameterKeys) })),
  };
}

export function hasPrintErrors(e: PrintErrors): boolean {
  return e.header.some(Boolean) || Boolean(e.dateLine) || e.signers.some((s) => s.title || s.line || s.name);
}

/** True when the layout is a canvas layout (made in the layout editor): the fields that the editor replaces are not used. */
export const hasCanvas = (p: RawPrint | null): boolean => p !== null && p.canvas !== undefined;

/**
 * The layout after "Apply" in the editor: `print.canvas` is set, and the fields that the objects replace (the header lines, the date line, the signers)
 * are emptied, so that nothing is kept in two places. The page setup and the switches stay (SPEC 22.3).
 */
export function applyCanvas(p: RawPrint, canvas: unknown): RawPrint {
  return { ...p, canvas, header: [], dateLine: '', signers: [] };
}

/** "Reset layout": the canvas goes, and the fields that it replaced are the defaults of the Phase 9 layout. */
export function resetCanvas(p: RawPrint): RawPrint {
  const d = defaultPrintSettings();
  const { canvas: _canvas, ...rest } = p;
  void _canvas;
  return { ...rest, header: [], dateLine: '', signers: [], repeatHeader: d.repeatHeader, pageNumbers: d.pageNumbers };
}
