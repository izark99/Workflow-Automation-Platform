import type { FlowDefinition, ParamBinding } from './types';

// A single-value setting of a step can take a parameter instead of a value (SPEC 13.3): `{"$param": "key"}`.

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Is the value a binding: an object with one key, `$param`, that holds a text that is not empty? */
export function isParamBinding(value: unknown): value is ParamBinding {
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  return keys.length === 1 && keys[0] === '$param' && typeof value.$param === 'string' && value.$param !== '';
}

/** Does the value hold an object with a `$param` key anywhere inside it (a list row, a nested object)? */
export function containsBindingKey(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsBindingKey);
  if (!isRecord(value)) return false;
  return '$param' in value || Object.values(value).some(containsBindingKey);
}

export interface BindingRef {
  nodeId: string;
  /** The path of the setting: `file`, or for the print layout `print.paper` or `print.header.0.text`. */
  setting: string;
  key: string;
}

/** The setting of a step that holds an object whose fields can take a parameter one by one (the print layout of an Output step, SPEC 16.1; the sheets of an Output step, SPEC 17.2). */
export const BINDABLE_CONTAINERS: readonly string[] = ['print', 'sheets'];

/** Every `$param` object inside a container, however deep, with its path (`print.header.0.text`). A list item is named by its position. */
export function bindingObjectsIn(value: unknown, path: string): { path: string; value: unknown }[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => bindingObjectsIn(v, `${path}.${i}`));
  if (!isRecord(value)) return [];
  if ('$param' in value) return [{ path, value }];
  return Object.entries(value).flatMap(([k, v]) => bindingObjectsIn(v, `${path}.${k}`));
}

/**
 * The paths of the bindings of the settings of a step: a binding directly in a setting (`file`), and a binding in a field of the print layout
 * (`print.paper`, `print.signers.1.title`).
 */
export function bindingPaths(settings: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const [name, value] of Object.entries(settings)) {
    if (isParamBinding(value)) out.push(name);
    else if (BINDABLE_CONTAINERS.includes(name)) out.push(...bindingObjectsIn(value, name).filter((b) => isParamBinding(b.value)).map((b) => b.path));
  }
  return out;
}

/** The value at a path of the settings (`print.header.0.text`), or undefined. */
export function getAt(settings: Record<string, unknown>, path: string): unknown {
  let cur: unknown = settings;
  for (const part of path.split('.')) {
    if (Array.isArray(cur)) cur = cur[Number(part)];
    else if (isRecord(cur)) cur = cur[part];
    else return undefined;
  }
  return cur;
}

function change(node: unknown, parts: string[], value: unknown, remove: boolean): unknown {
  const [head, ...rest] = parts;
  if (head === undefined) return value;
  if (Array.isArray(node)) {
    const copy = [...node];
    copy[Number(head)] = change(node[Number(head)], rest, value, remove);
    return copy;
  }
  const record = isRecord(node) ? { ...node } : {};
  if (rest.length === 0 && remove) delete record[head];
  else record[head] = change(record[head], rest, value, remove);
  return record;
}

/** The settings with the value at a path replaced; the settings that come in are not changed. */
export const setAt = (settings: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> => change(settings, path.split('.'), value, false) as Record<string, unknown>;

/** The settings without the field at a path. */
export const deleteAt = (settings: Record<string, unknown>, path: string): Record<string, unknown> => change(settings, path.split('.'), undefined, true) as Record<string, unknown>;

/** Every binding that sits in the settings of a step, at the top or in a field of the print layout. */
export function bindingsOf(definition: Pick<FlowDefinition, 'nodes'>): BindingRef[] {
  const out: BindingRef[] = [];
  for (const node of definition.nodes) {
    for (const setting of bindingPaths(node.settings)) out.push({ nodeId: node.id, setting, key: (getAt(node.settings, setting) as { $param: string }).$param });
  }
  return out;
}

/**
 * The definition as schemaVersion 3 when it has a binding. A definition without one is returned as it is, so that opening
 * a flow never rewrites it (a published version cannot change) and a version is never lowered.
 */
export function withBindingsVersion(definition: FlowDefinition): FlowDefinition {
  if (definition.schemaVersion >= 3 || bindingsOf(definition).length === 0) return definition;
  return { ...definition, schemaVersion: 3 };
}
