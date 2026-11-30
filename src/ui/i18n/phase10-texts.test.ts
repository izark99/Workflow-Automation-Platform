import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { placeholdersOf } from './format';
import { en } from './messages/en';
import { vi } from './messages/vi';

// T10.13: the texts of Phase 10 (the zoom of the print preview and the Output step with several sheets): each has a Vietnamese text that is its own
// (not a copy of the English), the same placeholders, and a place in the code that reads it (no key is left behind).
const KEYS = [
  'builder.printPreview.zoom', 'builder.printPreview.zoomOut', 'builder.printPreview.zoomIn', 'builder.printPreview.zoomLevel', 'builder.printPreview.fitWidth',
  'builder.printPreview.fitPage', 'builder.printPreview.fit', 'builder.printPreview.zoomLive', 'builder.printPreview.pages', 'builder.printPreview.pageFirst',
  'builder.printPreview.pagePrev', 'builder.printPreview.pageNext', 'builder.printPreview.pageLast',
  'builder.sheets.group', 'builder.sheets.sheetTitle', 'builder.sheets.source', 'builder.sheets.addSheet', 'builder.sheets.removeSheet', 'builder.sheets.moveUp',
  'builder.sheets.moveDown', 'builder.sheets.csv', 'builder.sheets.fieldOf', 'builder.sheets.problem', 'builder.sheets.tabs', 'builder.sheets.noSource',
  'builder.sheets.tooMany', 'builder.sheets.lastOne', 'builder.sheets.removed', 'builder.sheets.added',
  'builder.card.sheets', 'run.sheetsCount', 'run.writingSheet',
  'engine.sheetsNeedV6', 'engine.sheetNoCard', 'engine.sheetNoConnection', 'engine.sheetNoSource', 'engine.sheetSourceMissing', 'engine.sheetSourceMismatch', 'engine.sheetCsvTwo',
] as const;

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) return name === 'messages' ? [] : sources(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) && name !== 'messages.ts' ? [readFileSync(p, 'utf8')] : [];
  });
const code = sources('src').join('\n');

describe('the texts of Phase 10', () => {
  for (const key of KEYS) {
    it(`${key}: English, Vietnamese with the same placeholders, and read by the code`, () => {
      const english = (en as Record<string, string>)[key];
      const vietnamese = (vi as Record<string, string>)[key];
      expect(english, 'English').toBeTruthy();
      expect(vietnamese, 'Vietnamese').toBeTruthy();
      expect(placeholdersOf(vietnamese!)).toEqual(placeholdersOf(english!));
      // A short word may be the same in both (a unit or a name); every sentence and every label here is translated.
      expect(vietnamese, 'Vietnamese is not a copy of English').not.toBe(english);
      expect(code.includes(`'${key}'`) || code.includes(`"${key}"`), 'a place in the code reads it').toBe(true);
    });
  }

  it('the Vietnamese sentences of the checks are written with Vietnamese letters', () => {
    for (const key of KEYS.filter((k) => k.startsWith('engine.sheet'))) expect((vi as Record<string, string>)[key]).toMatch(/[ăâđêôơưáàảãạéèẻẽẹíìỉĩịóòỏõọúùủũụýỳỷỹỵ]/i);
  });
});
