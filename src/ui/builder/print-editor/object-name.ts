import type { CanvasObject } from '../../../engine/output/print/canvas/types';
import type { MessageKey, useT } from '../../i18n';
import { columnLetter, objectPlace } from './editor-model';

/** The name of an object for a screen reader and for the list: "Text box, columns B to F, row 3". */
export function objectName(o: CanvasObject, tableColumns: number, t: ReturnType<typeof useT>): string {
  const kind = t(`builder.printEditor.kind.${o.kind}` as MessageKey);
  const place = objectPlace(o, tableColumns);
  if (!place) return t('builder.printEditor.positionFooter', { kind });
  if (place.c1 === place.c2) return t('builder.printEditor.positionOne', { kind, col: columnLetter(place.c1), row: place.r1 });
  return t('builder.printEditor.position', { kind, from: columnLetter(place.c1), to: columnLetter(place.c2), row: place.r1 });
}

/** What a screen reader hears after a move or a resize: "Text box moved to columns C to F, row 4." */
export function placedText(o: CanvasObject, tableColumns: number, verb: 'moved' | 'resized', t: ReturnType<typeof useT>): string {
  const kind = t(`builder.printEditor.kind.${o.kind}` as MessageKey);
  const p = objectPlace(o, tableColumns);
  if (!p) return objectName(o, tableColumns, t);
  if (verb === 'resized') return t('builder.printEditor.announce.resized', { kind, from: columnLetter(p.c1), to: columnLetter(p.c2), r1: p.r1, r2: p.r2 });
  if (p.c1 === p.c2) return t('builder.printEditor.announce.movedOne', { kind, col: columnLetter(p.c1), row: p.r1 });
  return t('builder.printEditor.announce.moved', { kind, from: columnLetter(p.c1), to: columnLetter(p.c2), row: p.r1 });
}
