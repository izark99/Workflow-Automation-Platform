import { useMemo, useState } from 'react';
import type { CanvasWarning } from '../../../engine/output/print/canvas/place';
import type { CanvasObject } from '../../../engine/output/print/canvas/types';
import type { PrintLanguage } from '../../../engine/output/print/language';
import type { PrintSettings } from '../../../engine/output/print/settings';
import type { TokenContext } from '../../../engine/output/print/tokens';
import { Button, Dialog, Switch } from '../../components';
import { useT } from '../../i18n';
import type { MessageKey } from '../../i18n';
import { paperPixels } from '../print-zoom';
import { PrintZoomView } from '../print-zoom-view';
import '../print-paper.css';
import { columnLetter, editorPlan, objectPlace, openCanvas, pagesToShow, sampleTable } from './editor-model';
import { PageView } from './page-view';
import styles from './editor-dialog.module.css';

export interface PrintEditorDialogProps {
  /** The name of the sheet, for the title. */
  sheetName: string;
  /** The page setup and the Phase 9 fields, as the group Print layout shows them. */
  print: PrintSettings;
  /** The stored `print.canvas`, if any. */
  storedCanvas: unknown;
  /** The columns of the table. */
  columnNames: readonly string[];
  tokens: Omit<TokenContext, 'rows'>;
  language: PrintLanguage;
  /** Closes the popup. In this task the popup changes nothing, so there is nothing to ask. */
  onClose: () => void;
}

const objectName = (o: CanvasObject, tableColumns: number, t: ReturnType<typeof useT>): string => {
  const kind = t(`builder.printEditor.kind.${o.kind}` as MessageKey);
  const place = objectPlace(o, tableColumns);
  if (!place) return t('builder.printEditor.positionFooter', { kind });
  if (place.c1 === place.c2) return t('builder.printEditor.positionOne', { kind, col: columnLetter(place.c1), row: place.r1 });
  return t('builder.printEditor.position', { kind, from: columnLetter(place.c1), to: columnLetter(place.c2), row: place.r1 });
};

/**
 * The large popup of the print layout editor (SPEC 22.1). This version only shows: the page drawn from the plan of the file, the grid and all
 * pages on request, the objects with their names and modes, and the warnings of the plan. Nothing changes until "Apply" exists to write it.
 */
export function PrintEditorDialog({ sheetName, print, storedCanvas, columnNames, tokens, language, onClose }: PrintEditorDialogProps) {
  const t = useT();
  const [grid, setGrid] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const opened = useMemo(() => openCanvas(storedCanvas, print, Math.max(1, columnNames.length)), [storedCanvas, print, columnNames.length]);
  const table = useMemo(() => sampleTable(columnNames, t('builder.printEditor.sample' as MessageKey)), [columnNames, t]);
  const model = useMemo(() => editorPlan({ print, canvas: opened.canvas, table, tokens, language }), [print, opened.canvas, table, tokens, language]);
  const { plan, pages } = model;
  const shown = pagesToShow(pages, showAll);
  const pageLabel = (n: number): string => t('builder.printPreview.pageLabel', { n, total: pages.length });
  const warningsOf = (w: CanvasWarning): string => t(`builder.printEditor.warning.${w.code}` as MessageKey);

  return (
    <Dialog
      wide
      title={t('builder.printEditor.title', { sheet: sheetName })}
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>{t('builder.printEditor.cancel')}</Button>
          <Button variant="primary" disabled data-apply>{t('builder.printEditor.apply')}</Button>
        </>
      }
    >
      <div className={styles.body}>
        <div className={styles.main}>
          <div className={styles.toolbar} role="toolbar" aria-label={t('builder.printEditor.toolbar')}>
            <Switch checked={grid} onChange={setGrid}>{t('builder.printEditor.showGrid')}</Switch>
            <Switch checked={showAll} onChange={setShowAll}>{t('builder.printEditor.showAll')}</Switch>
          </div>
          <PrintZoomView
            showPages={false}
            paper={paperPixels(plan.page.width, plan.page.height)}
            pageCount={1}
            label={t('builder.printEditor.pageArea')}
            renderPage={(_, scale) => (
              <div className={styles.stack}>
                {shown.map((p) => (
                  <div key={p.number}>
                    {showAll ? <p className={styles.label}>{pageLabel(p.number)}</p> : null}
                    <PageView plan={plan} table={model.table} preview={p} margins={print.margins} scale={scale} grid={grid} label={pageLabel(p.number)} />
                  </div>
                ))}
              </div>
            )}
          />
        </div>
        <aside className={styles.side} aria-label={t('builder.printEditor.objects')}>
          <h3 className={styles.heading}>{t('builder.printEditor.objects')}</h3>
          {plan.objects.length === 0 ? <p className={styles.note}>{t('builder.printEditor.noObjects')}</p> : null}
          <ul className={styles.list}>
            {plan.objects.map((o) => (
              <li key={o.id} className={styles.object} data-object-id={o.id}>
                {objectName(o, plan.tableColumns, t)}
                {o.kind !== 'table' ? <span className={styles.mode}>{` · ${t(`builder.printEditor.mode.${o.mode}` as MessageKey)}`}</span> : null}
                {plan.warnings.filter((w) => w.id === o.id).map((w) => (
                  <div key={w.code} className={styles.warning} role="status">{warningsOf(w)}</div>
                ))}
              </li>
            ))}
          </ul>
          {opened.problems.length > 0 ? <p className={styles.note} role="status">{t('builder.printEditor.invalid', { first: opened.problems[0]! })}</p> : opened.converted ? <p className={styles.note}>{t('builder.printEditor.converted')}</p> : null}
          <p className={styles.note}>{t('builder.printEditor.sampleNote')}</p>
        </aside>
      </div>
    </Dialog>
  );
}
