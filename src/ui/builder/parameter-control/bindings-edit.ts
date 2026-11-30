import { bindableSetting } from '../../../engine/flow/bindable';
import { bindingPaths, deleteAt, getAt, isParamBinding, setAt } from '../../../engine/flow/bindings';
import type { NodeType } from '../../../engine/flow/types';

// Pure edits of the settings of a step for the parameter control (SPEC 13.3). A form knows only plain values: the Configure
// tab shows it the step with a placeholder where a setting is bound, and puts the bindings back when the form saves.

type Settings = Record<string, unknown>;

/** The paths of the settings that hold a binding: a setting (`file`), or a field of the print layout (`print.paper`). */
export const boundNames = (settings: Settings): string[] => bindingPaths(settings);

/** The settings that hold a binding directly. A binding in a field of the print layout stays in the layout: its group of the form keeps it. */
const topLevelBound = (settings: Settings): string[] => Object.entries(settings).filter(([, v]) => isParamBinding(v)).map(([k]) => k);

/** The settings as a form sees them: every binding of a setting replaced by the placeholder of its setting. */
export function hiddenFromForm(type: NodeType, settings: Settings): Settings {
  const names = topLevelBound(settings);
  if (names.length === 0) return settings;
  const out = { ...settings };
  for (const name of names) {
    const setting = bindableSetting(type, name);
    if (setting) out[name] = setting.placeholder;
    else delete out[name];
  }
  return out;
}

/** What a form saved, with the bindings of the current settings written over it. */
export function putBindingsBack(saved: Settings, current: Settings): Settings {
  const names = topLevelBound(current);
  if (names.length === 0) return saved;
  const out = { ...saved };
  for (const name of names) out[name] = current[name];
  return out;
}

export const bindSetting = (settings: Settings, name: string, key: string): Settings => setAt(settings, name, { $param: key });

/** Gives a field back: its last fixed value, or unset when it had none and may be unset, else its placeholder. */
export function unbindSetting(type: NodeType, settings: Settings, name: string, lastFixed: unknown): Settings {
  const setting = bindableSetting(type, name);
  if (lastFixed !== undefined) return setAt(settings, name, lastFixed);
  if (setting && !setting.optional) return setAt(settings, name, setting.placeholder);
  return deleteAt(settings, name);
}

/** The value at the path of a setting (`print.header.0.text`). */
export const valueAt = (settings: Settings, name: string): unknown => getAt(settings, name);
