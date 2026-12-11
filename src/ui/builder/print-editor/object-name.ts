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
