// The pure rules of the group "Sheets" of an Output step (SPEC 17.2, DESIGN "Sheets of an Output step"): the cards from the settings and the
// connections, and add, remove, move, change the source, and what a connection made or removed on the canvas does to the cards.
//
// A card stores its source (`stepId:handle`). The connections into the step are always `in1`, `in2`, ... in the order of the cards, so these
// functions write the cards and then write the connections from them: the two cannot disagree after one of these operations.
import { withBindingPlaceholders } from '../../../engine/flow/bindable';
import { validateFlow } from '../../../engine/flow/validate';
import { MAX_SHEETS, checkOutputNodes } from '../../../engine/nodes/output';
import { defaultSheetName } from '../../../engine/output/sheet-names';
import { withSheetsVersion } from '../../../engine/flow/steps-version';
import type { FlowDefinition, FlowEdge } from '../../../engine/flow/types';
import { isParamBinding } from '../../../engine/flow/bindings';
import { errorText, translate } from '../../i18n';
import { edgeId, outputHandlesOf, reaches, resolvedEdges, updateSettings } from '../graph';

/** One sheet as the form shows it. */
export interface SheetCard {
  index: number;
  /** `stepId:handle`, or an empty text when the card has no source. */
  source: string;
  /** The name as the form shows it: a name that holds a parameter is the placeholder of the field. */
  name: string;
  /** The `$param` object when the name takes a parameter. */
  nameBinding?: unknown;
  sort: unknown[];
  /** Undefined: all the columns. */
  columns: string[] | undefined;
  numberLikeText: string[];
  /** The print layout of the sheet, or undefined. */
  print: unknown;
  /** The connection `in{index + 1}` exists and comes from the source of the card. */
  connected: boolean;
}

/** What happened to the cards when the canvas changed, for the polite message of the group. */
export type SheetNote = { kind: 'removed'; n: number; name: string } | { kind: 'added'; n: number; name: string };

export type SheetsResult = { ok: true; definition: FlowDefinition } | { ok: false; reason: string };

const OLD_KEYS = ['sheet', 'sort', 'columns', 'numberLikeText', 'print'] as const;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const names = (v: unknown): string[] => list(v).filter((x): x is string => typeof x === 'string');

const find = (def: FlowDefinition, id: string) => def.nodes.find((n) => n.id === id);
const labelOf = (def: FlowDefinition, stepId: string): string => {
  const n = find(def, stepId);
  return n ? (n.label ?? n.id) : stepId;
};
const sourceStep = (source: string): string => source.slice(0, Math.max(0, source.lastIndexOf(':')));

/** The connections into the step, in the order of their handles, as `stepId:handle`. */
function connectionsInto(def: FlowDefinition, id: string): { handle: number; source: string }[] {
  return resolvedEdges(def)
    .filter((e) => e.target === id)
    .map((e) => ({ handle: Number(/^in(\d+)$/.exec(e.targetHandle)?.[1] ?? 0), source: `${e.source}:${e.sourceHandle}` }))
    .filter((c) => c.handle > 0)
    .sort((a, b) => a.handle - b.handle);
}

/** True while the step still has the settings of a single sheet at the top (every definition before Phase 10). */
export const hasOldShape = (settings: Record<string, unknown>): boolean => !Array.isArray(settings.sheets);

/** The sheet cards of a step: the cards of its settings, or the one sheet of the old settings. */
export function sheetCards(def: FlowDefinition, id: string): SheetCard[] {
  const node = find(def, id);
  if (!node) return [];
  const into = new Map(connectionsInto(def, id).map((c) => [c.handle, c.source]));
  const s = node.settings;
  if (hasOldShape(s)) {
    const source = into.get(1) ?? '';
    return [{ index: 0, source, name: typeof s.sheet === 'string' ? s.sheet : isParamBinding(s.sheet) ? 'Sheet1' : '', sort: list(s.sort), columns: Array.isArray(s.columns) ? names(s.columns) : undefined, numberLikeText: names(s.numberLikeText), print: s.print, connected: source !== '' }];
  }
  return list(s.sheets).map((raw, i) => {
    const c = isRecord(raw) ? raw : {};
    const source = typeof c.source === 'string' ? c.source : '';
    return { index: i, source, name: typeof c.name === 'string' ? c.name : isParamBinding(c.name) ? 'Sheet1' : '', ...(isParamBinding(c.name) ? { nameBinding: c.name } : {}), sort: list(c.sort), columns: Array.isArray(c.columns) ? names(c.columns) : undefined, numberLikeText: names(c.numberLikeText), print: c.print, connected: source !== '' && into.get(i + 1) === source };
  });
}

/** The settings of a card, without the fields that are empty. */
function cardSettings(c: SheetCard): Record<string, unknown> {
  return {
    source: c.source,
    name: c.nameBinding ?? c.name,
    ...(c.sort.length > 0 ? { sort: c.sort } : {}),
    ...(c.columns ? { columns: c.columns } : {}),
    ...(c.numberLikeText.length > 0 ? { numberLikeText: c.numberLikeText } : {}),
    ...(c.print !== undefined ? { print: c.print } : {}),
  };
}

/** The default name for a new sheet from `source`: unique among the sheets of the workbook that the step writes into (all Output steps with its file name). */
export function newSheetName(def: FlowDefinition, id: string, source: string): string {
  const file = find(def, id)?.settings.file ?? 'Result';
  const taken: string[] = [];
  for (const n of def.nodes) {
    if (n.type !== 'output' || (n.settings.file ?? 'Result') !== file) continue;
    for (const c of sheetCards(def, n.id)) if (c.name !== '') taken.push(c.name);
  }
  return defaultSheetName(labelOf(def, sourceStep(source)), taken);
}

/**
 * The definition with these cards: the settings hold `sheets` (and none of the old fields), and the connections into the step are
 * `in1`, `in2`, ... from the sources of the cards in their order. A card with no source has no connection. Refuses a loop.
 */
function apply(def: FlowDefinition, id: string, cards: SheetCard[]): SheetsResult {
  const node = find(def, id);
  if (!node) return { ok: false, reason: translate('builder.connect.gone') };
  const settings: Record<string, unknown> = { ...node.settings, sheets: cards.map(cardSettings) };
  for (const k of OLD_KEYS) delete settings[k];
  const edges: FlowEdge[] = resolvedEdges(def).filter((e) => e.target !== id);
  for (const [i, c] of cards.entries()) {
    if (c.source === '') continue;
    const cut = c.source.lastIndexOf(':');
    const from = find(def, c.source.slice(0, cut));
    const handle = c.source.slice(cut + 1);
    if (!from || !outputHandlesOf(from.type).includes(handle)) return { ok: false, reason: translate('builder.connect.gone') };
    if (from.id === id || reaches(def, id, from.id)) return { ok: false, reason: translate('builder.connect.loop', { from: from.label ?? from.id, to: node.label ?? node.id }) };
    const edge: FlowEdge = { source: from.id, sourceHandle: handle, target: id, targetHandle: `in${i + 1}` };
    edges.push({ ...edge, id: edgeId(edge) });
  }
  const next: FlowDefinition = updateSettings({ ...def, edges }, id, settings);
  return { ok: true, definition: withSheetsVersion(next) };
}

/** Adds a sheet that takes its table from `source`: the first press on an old step moves its settings into the first card. */
export function addSheet(def: FlowDefinition, id: string, source: string): SheetsResult {
  const cards = sheetCards(def, id);
  if (source === '') return { ok: false, reason: translate('builder.sheets.noSource') };
  if (cards.length >= MAX_SHEETS) return { ok: false, reason: translate('builder.sheets.tooMany', { max: MAX_SHEETS }) };
  return apply(def, id, [...cards, { index: cards.length, source, name: newSheetName(def, id, source), sort: [], columns: undefined, numberLikeText: [], print: undefined, connected: false }]);
}

/** Removes a sheet and its connection; the sheets after it move up. A step keeps at least one sheet. */
export function removeSheet(def: FlowDefinition, id: string, index: number): SheetsResult {
  const cards = sheetCards(def, id);
  if (index < 0 || index >= cards.length) return { ok: true, definition: def };
  if (cards.length === 1) return { ok: false, reason: translate('builder.sheets.lastOne') };
  return apply(def, id, cards.filter((_, i) => i !== index));
}

/** Moves a sheet one place up or down, and its connection with it. At the end of the list nothing changes. */
export function moveSheet(def: FlowDefinition, id: string, index: number, direction: 'up' | 'down'): SheetsResult {
  const cards = sheetCards(def, id);
  const to = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || index >= cards.length || to < 0 || to >= cards.length) return { ok: true, definition: def };
  const next = [...cards];
  [next[index], next[to]] = [next[to]!, next[index]!];
  return apply(def, id, next);
}

/** Changes the source of a sheet: the connection moves with it, the name and the other settings of the sheet stay. */
export function changeSource(def: FlowDefinition, id: string, index: number, source: string): SheetsResult {
  const cards = sheetCards(def, id);
  if (index < 0 || index >= cards.length) return { ok: true, definition: def };
  return apply(def, id, cards.map((c, i) => (i === index ? { ...c, source } : c)));
}

/** Replaces the settings of one sheet (its name, sort, columns, number-like text, print layout) with the values of the form. */
export function setSheet(def: FlowDefinition, id: string, index: number, values: Partial<Pick<SheetCard, 'name' | 'sort' | 'columns' | 'numberLikeText' | 'print'>>): FlowDefinition {
  const node = find(def, id);
  if (!node) return def;
  if (hasOldShape(node.settings)) {
    const s: Record<string, unknown> = { ...node.settings };
    const set = (k: string, v: unknown, empty: boolean): void => {
      if (empty) delete s[k];
      else s[k] = v;
    };
    if ('name' in values) s.sheet = values.name;
    if ('sort' in values) set('sort', values.sort, (values.sort ?? []).length === 0);
    if ('columns' in values) set('columns', values.columns, values.columns === undefined);
    if ('numberLikeText' in values) set('numberLikeText', values.numberLikeText, (values.numberLikeText ?? []).length === 0);
    if ('print' in values) set('print', values.print, values.print === undefined);
    return updateSettings(def, id, s);
  }
  const cards = sheetCards(def, id).map((c, i) => (i === index ? { ...c, ...values } : c));
  return withSheetsVersion(updateSettings(def, id, { ...node.settings, sheets: cards.map(cardSettings) }));
}

/**
 * Brings the cards in step with the connections after the canvas changed (a connection made or removed): a card whose connection is gone is removed,
 * and a connection with no card gets a new card at the end with the default name. The connections are renumbered to follow the cards.
 * The definition comes back as it is when nothing needs to change.
 */
export function syncSheets(def: FlowDefinition, id: string): { definition: FlowDefinition; notes: SheetNote[] } {
  const node = find(def, id);
  if (!node) return { definition: def, notes: [] };
  const into = connectionsInto(def, id);
  const cards = sheetCards(def, id);
  const old = hasOldShape(node.settings);
  if (old && into.length <= 1) return { definition: def, notes: [] };
  if (!old && cards.length === into.length && cards.every((c, i) => c.source === into[i]!.source) && into.every((c, i) => c.handle === i + 1)) return { definition: def, notes: [] };
  // Match the cards with the connections by source, one for one, in order. A card whose connection was replaced on the same input (the Setup
  // tab does that) takes the new source and keeps its settings.
  const free = [...into];
  const kept: SheetCard[] = [];
  const notes: SheetNote[] = [];
  const unmatched: SheetCard[] = [];
  for (const c of old ? [] : cards) {
    const at = c.source === '' ? -1 : free.findIndex((f) => f.source === c.source);
    if (at >= 0) {
      free.splice(at, 1);
      kept.push(c);
    } else unmatched.push(c);
  }
  for (const c of unmatched) {
    const at = free.findIndex((f) => f.handle === c.index + 1);
    if (at >= 0) {
      kept.splice(kept.findIndex((k) => k.index > c.index) < 0 ? kept.length : kept.findIndex((k) => k.index > c.index), 0, { ...c, source: free[at]!.source });
      free.splice(at, 1);
    } else notes.push({ kind: 'removed', n: c.index + 1, name: c.name });
  }
  // The old shape is the first card when its connection is still there.
  let base = kept;
  if (old) {
    const first = cards[0]!;
    const at = first.source === '' ? -1 : free.findIndex((f) => f.source === first.source);
    if (at >= 0) {
      free.splice(at, 1);
      base = [first];
    }
  }
  const result = [...base];
  for (const { source } of free) {
    const name = newSheetName(updateSettings(def, id, { ...node.settings, sheets: result.map(cardSettings) }), id, source);
    result.push({ index: result.length, source, name, sort: [], columns: undefined, numberLikeText: [], print: undefined, connected: true });
    notes.push({ kind: 'added', n: result.length, name });
  }
  if (result.length === 0) return { definition: def, notes: [] };
  // Write the cards and the connections, without a check for a loop: the connections came from the canvas, which checked them.
  const settings: Record<string, unknown> = { ...node.settings, sheets: result.map(cardSettings) };
  for (const k of OLD_KEYS) delete settings[k];
  const edges: FlowEdge[] = resolvedEdges(def).filter((e) => e.target !== id);
  result.forEach((c, i) => {
    const cut = c.source.lastIndexOf(':');
    const edge: FlowEdge = { source: c.source.slice(0, cut), sourceHandle: c.source.slice(cut + 1), target: id, targetHandle: `in${i + 1}` };
    edges.push({ ...edge, id: edgeId(edge) });
  });
  return { definition: withSheetsVersion(updateSettings({ ...def, edges }, id, settings)), notes };
}

/**
 * Brings the sheet cards of every Output step in step with its connections, after any change of the definition (the canvas, the Setup tab, a delete).
 * A step whose settings are the old shape with one connection or none is left alone. The same object comes back when nothing changes.
 */
export function syncOutputSheets(def: FlowDefinition): { definition: FlowDefinition; notes: { stepId: string; notes: SheetNote[] }[] } {
  let current = def;
  const all: { stepId: string; notes: SheetNote[] }[] = [];
  for (const node of def.nodes) {
    if (node.type !== 'output') continue;
    const r = syncSheets(current, node.id);
    if (r.definition !== current) {
      current = r.definition;
      if (r.notes.length > 0) all.push({ stepId: node.id, notes: r.notes });
    }
  }
  return { definition: current, notes: all };
}

/** The settings of a step with one sheet as the old shape (the first card moved to the top), for the format csv. Undefined when the step has more than one sheet. */
export function oldShapeSettings(def: FlowDefinition, id: string): Record<string, unknown> | undefined {
  const node = find(def, id);
  if (!node) return undefined;
  if (hasOldShape(node.settings)) return node.settings;
  const cards = sheetCards(def, id);
  if (cards.length !== 1) return undefined;
  const c = cards[0]!;
  const s: Record<string, unknown> = { ...node.settings };
  delete s.sheets;
  if (c.sort.length > 0) s.sort = c.sort;
  if (c.columns) s.columns = c.columns;
  if (c.numberLikeText.length > 0) s.numberLikeText = c.numberLikeText;
  return s;
}

/** What is wrong with the sheets of one Output step, as sentences for the screen: the engine's checks of names, connections and sources (SPEC 17.2 item 6). */
export function sheetProblems(definition: FlowDefinition, stepId: string): string[] {
  const problems: string[] = [];
  try {
    checkOutputNodes(withBindingPlaceholders(definition));
  } catch (e) {
    const text = errorText(e);
    if (text.includes(`"${stepId}"`)) problems.push(text);
  }
  const checked = validateFlow(definition);
  if (!checked.ok) for (const e of checked.errors) if (e.nodeId === stepId && (e.code === 'invalid_sheets' || e.messageId?.startsWith('engine.sheet'))) problems.push(errorText(e));
  return problems;
}
