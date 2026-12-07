import type { FlowDefinition } from '../flow/types';

/** Keys that come first in an exported file, in this order (SPEC 20.1). Any other key follows in its own order. */
const LEADING_KEYS = ['schemaVersion', 'name', 'parameters', 'nodes', 'edges'] as const;
const ILLEGAL_CHARS = /[\\/:*?"<>|]/g;
const MAX_NAME_LENGTH = 80;

const isControl = (ch: string): boolean => {
  const code = ch.codePointAt(0) ?? 0;
  return code <= 0x1f || code === 0x7f;
};

/** `<flow name>-v<number>.flow.json` (SPEC 20.1 point 4). */
export function flowFileName(flowName: string, versionNumber: number): string {
  const cleaned = Array.from(flowName.normalize('NFC').replace(ILLEGAL_CHARS, '-'), (ch) => (isControl(ch) ? '-' : ch)).join('').trim();
  const base = cleaned === '' ? 'flow' : Array.from(cleaned).slice(0, MAX_NAME_LENGTH).join('');
  return `${base}-v${versionNumber}.flow.json`;
}

/**
 * The text of a flow file and its file name. The file is the definition with `name` set; the same input gives the same bytes.
 * `schemaVersion` is written as it is and never changed. The input is not modified.
 */
export function exportFlow(definition: FlowDefinition, name: string, versionNumber: number): { text: string; fileName: string } {
  const source = { ...definition, name } as unknown as Record<string, unknown>;
  const ordered: Record<string, unknown> = {};
  for (const key of LEADING_KEYS) {
    if (key in source) ordered[key] = source[key];
  }
  for (const key of Object.keys(source)) {
    if (!(key in ordered)) ordered[key] = source[key];
  }
  return { text: `${JSON.stringify(ordered, null, 2)}\n`, fileName: flowFileName(name, versionNumber) };
}
