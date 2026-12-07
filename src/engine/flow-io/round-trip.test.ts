import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { FlowDefinition } from '../flow/types';
import { exportFlow } from './export';
import { readFlowText } from './read';

// The files of the `flows/` folder (read only). The flows that the acceptance kits build are round-tripped on every run in
// `acceptance/page.ts`, so every acceptance spec checks its own flow.
const FLOWS = join(__dirname, '../../../flows');
const files = readdirSync(FLOWS).filter((f) => f.endsWith('.json'));

describe('the files of flows/ go through the export and the reader and come back equal', () => {
  it('there is at least the acceptance flow', () => {
    expect(files).toContain('monthly-timesheet.flow.json');
  });
  it.each(files)('%s', (file) => {
    const original = readFileSync(join(FLOWS, file), 'utf8');
    const definition = JSON.parse(original) as FlowDefinition;

    // It imports as it is.
    const direct = readFlowText(original, { refTableNames: [] });
    expect(direct.ok).toBe(true);

    const { text } = exportFlow(definition, definition.name ?? 'flow', 1);
    const back = readFlowText(text, { refTableNames: [] });
    if (!back.ok) throw new Error(JSON.stringify(back.errors));
    expect(back.definition).toEqual(definition);
    expect(back.name).toBe(definition.name);
    // The same bytes again from what was read.
    expect(exportFlow(back.definition, back.name, 1).text).toBe(text);
  });
});
