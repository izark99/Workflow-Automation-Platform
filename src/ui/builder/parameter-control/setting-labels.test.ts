import { describe, expect, it } from 'vitest';
import { BINDABLE_SETTINGS } from '../../../engine/flow/bindable';
import { NODE_TYPES } from '../../../engine/flow/types';
import { SETTING_LABEL_KEYS, settingLabel } from './setting-labels';

describe('setting labels', () => {
  it('every setting that can take a parameter has a label, and nothing else has one', () => {
    for (const type of NODE_TYPES) {
      const have = Object.keys(SETTING_LABEL_KEYS[type] ?? {}).sort();
      const want = BINDABLE_SETTINGS[type].map((s) => s.name).sort();
      expect(have, type).toEqual(want);
    }
  });
  it('writes the label of the form, and the name of an unknown setting as it is', () => {
    expect(settingLabel('input_file', 'headerRow')).toBe('Header row');
    expect(settingLabel('output', 'format')).toBe('File type');
    expect(settingLabel('filter', 'whatever')).toBe('whatever');
  });

  it('names a field of the print layout: the page fields by their label, and a field of a line or a signer with its number', () => {
    expect(settingLabel('output', 'print.paper')).toBe('Paper');
    expect(settingLabel('output', 'print.fitWidth')).toBe('Fit all columns on one page wide');
    expect(settingLabel('output', 'print.header.0.text')).toBe('Header line 1');
    expect(settingLabel('output', 'print.header.2.bold')).toBe('Bold line 3');
    expect(settingLabel('output', 'print.signers.1.title')).toBe('Signer title 2');
    expect(settingLabel('output', 'print.signers.0.name')).toBe('Signer name (optional) 1');
    expect(settingLabel('output', 'print.nope')).toBe('print.nope');
  });
});
