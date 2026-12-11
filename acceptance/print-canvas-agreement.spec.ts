import { expect, test } from '@playwright/test';
import { base, columns, compareAgreement, generatedLayouts, numbers, readBack, rowsOf, sign, table, text, tokens } from '../src/engine/output/print/canvas/agreement-kit';
import { checkCanvas } from '../src/engine/output/print/canvas/check';
import { planCanvas } from '../src/engine/output/print/canvas/plan-canvas';
import { resolvedTexts } from '../src/engine/output/print/tokens';
import { csvOf, runGenerated } from './new-steps-kit';
import type { RunReply } from './page';

// T15.26 (SPEC 22.5 item 3, G1 of Phase 15): the agreement of the plan, the model of the preview and the cells of the xlsx file for every generated layout,
// here with the real engine in Chromium (a flow with an Output step whose layout has a canvas). The file is read back with nothing but its own parts;
// the plan and the preview model are made in the test from the same rows and the same layout, and `compareAgreement` says whether they are the same pages.
// The unit test `src/engine/output/print/canvas/agreement.test.ts` makes the same comparison with the writer called directly.

function bytesOf(reply: RunReply): Uint8Array {
  if (!reply.ok) throw new Error(`The engine stopped (${reply.code}): ${reply.message}`);
  return new Uint8Array(Buffer.from(reply.files[0]!.base64, 'base64'));
}

test.describe('A layout with a canvas', () => {
  test.setTimeout(290_000);
  test('the plan, the preview model and the cells of the xlsx agree for every generated layout', async ({ page }) => {
    const hand = [
      base([text('title', { cols: 4, bold: true, size: 'large', align: 'center' }), text('band', { row: 3, cols: 4, mode: 'every' }), table(4), sign('sign', { row: 9, rows: 7 }), numbers('n', 'every', 'right')]),
      base([text('a', { row: 1 }), table(3), text('b', { row: 6, mode: 'last' }), numbers('n', 'first', 'left')]),
    ];
    const layouts = [...hand.map((print, i) => ({ rows: i === 0 ? 180 : 9, withWrap: i === 0, print })), ...generatedLayouts(40).filter((g) => checkCanvas(g.print.canvas).canvas !== null).slice(0, 14)];
    // The generator also makes layouts that the check of the flow refuses (a mode "follows" above the table): the engine says no to those, and they are left out here.
    expect(layouts.length).toBeGreaterThan(8);
    let most = 0;
    for (const [i, g] of layouts.entries()) {
      const rows = rowsOf(g.rows, g.withWrap);
      const files = { File: { name: 'people.csv', text: csvOf(columns.map((c) => c.name), rows) } };
      const reply = await runGenerated(page, { inputs: ['File'], files, nodes: [], edges: [], outputs: [{ sheet: 'Report', from: 'in_File', print: g.print }] });
      const plan = planCanvas({ columns, rows, numberLikeText: [], print: resolvedTexts(g.print, tokens), language: 'vi' });
      compareAgreement((value, message) => expect(value, `layout ${i}: ${message ?? ''}`), plan, await readBack(bytesOf(reply), 'vi'), rows);
      most = Math.max(most, plan.pages.length);
    }
    expect(most).toBeGreaterThan(10);
  });
});
