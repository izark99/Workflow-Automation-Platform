import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { planCanvas, previewPages } from '../../../engine/output/print/canvas/plan-canvas';
import { MAX_PRINT_ROWS } from '../../../engine/output/print/settings';
import { resolvedTexts } from '../../../engine/output/print/tokens';
import type { TokenContext } from '../../../engine/output/print/tokens';
import { Button, Dialog, Icon } from '../../components';
import { useT } from '../../i18n';
import { paperPixels } from '../print-zoom';
import { PrintZoomView } from '../print-zoom-view';
import '../print-paper.css';
import type { PrintPreviewProps } from '../print-preview';
import { PageView } from './page-view';
import styles from '../print-preview.module.css';

/** The factor that fits a page of `paperWidth` points into the box that holds it. */
function useFit(paperWidth: number): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.25);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (): void => setK(el.clientWidth / ((paperWidth * 96) / 72));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [paperWidth]);
  return [ref, k];
}

/** One page of a layout from the editor, fitted to the width of its box. A click opens the large dialog on it. */
function FittedPage({ children, paperWidth, onOpen }: { children: (scale: number) => React.ReactNode; paperWidth: number; onOpen: () => void }) {
  const [ref, k] = useFit(paperWidth);
  return (
    <div ref={ref} data-openable="true" onClick={onOpen} style={{ width: '100%' }}>
      {children(k)}
    </div>
  );
}

/**
 * The print preview of the Test tab (SPEC 17.1) for a layout that has a canvas: the first page and the last page of the report, drawn from the plan of the
 * file with the rows of the run (SPEC 22.5, D141). The page is the one that the layout editor draws.
 */
export function CanvasPrintPreview({ stepName, sheetName, print, numberLikeText, tokens, language, report, stale, large, largePage = 0, onOpenLarge, onCloseLarge }: PrintPreviewProps) {
  const t = useT();
  const printKey = JSON.stringify(print);
  const tokenKey = JSON.stringify(tokens);
  const numberKey = numberLikeText.join('\u0000');
  const planned = useMemo(() => {
    if (report.status !== 'ready' || report.data.totalRows > MAX_PRINT_ROWS) return null;
    const resolved = resolvedTexts(JSON.parse(printKey) as typeof print, { ...(JSON.parse(tokenKey) as Omit<TokenContext, 'rows'>), rows: report.data.totalRows });
    const plan = planCanvas({ columns: report.data.columns, rows: report.data.rows, numberLikeText: numberKey === '' ? [] : numberKey.split('\u0000'), print: resolved, language });
    return { plan, pages: previewPages(plan), table: { columns: report.data.columns, rows: report.data.rows }, margins: resolved.margins };
  }, [report, printKey, tokenKey, numberKey, language]);

  const label = (n: number, total: number): string => t('builder.printPreview.pageLabel', { n, total });
  const view = (i: number, scale: number): React.ReactNode =>
    planned ? <PageView plan={planned.plan} table={planned.table} preview={planned.pages[i]!} margins={planned.margins} scale={scale} grid={false} label={label(i + 1, planned.pages.length)} numberLikeText={numberKey === '' ? [] : numberKey.split('\u0000')} /> : null;

  let note: React.ReactNode;
  if (report.status === 'idle') note = <p className={styles.note}>{t('builder.printPreview.noRows')}</p>;
  else if (report.status === 'loading') note = <p className={styles.note} role="status">{t('builder.printPreview.loading')}</p>;
  else if (report.status === 'error') note = <p className={styles.note} role="status">{report.message}</p>;
  else if (!planned) note = <p className={styles.note} role="status">{t('engine.printTooManyRows', { sheet: sheetName, rows: report.data.totalRows.toLocaleString('en-US'), max: MAX_PRINT_ROWS.toLocaleString('en-US') })}</p>;
  else {
    note = (
      <>
        {stale ? <p className={styles.note} role="status">{t('builder.preview.stale')}</p> : null}
        <p className={styles.note}>{t('builder.printPreview.exact', { n: planned.pages.length })}</p>
      </>
    );
  }
  const lastIndex = planned ? planned.pages.length - 1 : 0;

  return (
    <section className={styles.block} aria-label={t('builder.printPreview.title')}>
      <div className={styles.titleRow}>
        <strong>{t('builder.printPreview.title')}</strong>
        {planned ? (
          <Button size="sm" icon data-open-large aria-label={t('builder.printPreview.openLarge')} onClick={() => onOpenLarge(0)}>
            <Icon name="maximize" />
          </Button>
        ) : null}
      </div>
      {planned ? (
        <div className={styles.pages} data-canvas-preview>
          <figure className={styles.figure}>
            <FittedPage paperWidth={planned.plan.page.width} onOpen={() => onOpenLarge(0)}>{(k) => view(0, k)}</FittedPage>
            <figcaption>{t('builder.printPreview.first')}</figcaption>
          </figure>
          {lastIndex > 0 ? (
            <figure className={styles.figure}>
              <FittedPage paperWidth={planned.plan.page.width} onOpen={() => onOpenLarge(lastIndex)}>{(k) => view(lastIndex, k)}</FittedPage>
              <figcaption>{t('builder.printPreview.last')}</figcaption>
            </figure>
          ) : null}
        </div>
      ) : null}
      {note}
      {large && planned ? (
        <Dialog wide title={t('builder.printPreview.popupTitle', { step: stepName })} onClose={onCloseLarge} actions={<Button onClick={onCloseLarge}>{t('builder.preview.close')}</Button>}>
          <PrintZoomView paper={paperPixels(planned.plan.page.width, planned.plan.page.height)} pageCount={planned.pages.length} initialPage={largePage} label={t('builder.printPreview.title')} renderPage={(i, scale) => view(i, scale)} />
          {note}
        </Dialog>
      ) : null}
    </section>
  );
}
