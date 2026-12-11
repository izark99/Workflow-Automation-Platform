import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { FONT_POINTS, LINE_POINTS, MARGIN_POINTS, ROW_POINTS, columnPoints } from '../../engine/output/print/pagination';
import { footerText, planPrint, planRowCells } from '../../engine/output/print/plan';
import type { PrintPlan, PlannedPage } from '../../engine/output/print/plan';
import type { PrintLanguage } from '../../engine/output/print/language';
import { MAX_PRINT_ROWS } from '../../engine/output/print/settings';
import type { PrintSettings } from '../../engine/output/print/settings';
import { resolvedTexts } from '../../engine/output/print/tokens';
import type { TokenContext } from '../../engine/output/print/tokens';
import type { Cell, Column } from '../../engine/types';
import { Button, Dialog, Icon } from '../components';
import { CanvasPrintPreview } from './print-editor/canvas-preview';
import { paperPixels } from './print-zoom';
import { PrintZoomView } from './print-zoom-view';
import './print-paper.css';
import { useT } from '../i18n';
import type { PreviewData } from './preview-runner';
import styles from './print-preview.module.css';

/** The whole report for the print preview: every row of the table (up to the limit of a print layout), or why there is none. */
export type ReportState = { status: 'idle' } | { status: 'loading' } | { status: 'ready'; data: PreviewData } | { status: 'error'; message: string };

export interface PrintPreviewProps {
  stepName: string;
  sheetName: string;
  print: PrintSettings;
  numberLikeText: string[];
  tokens: Omit<TokenContext, 'rows'>;
  language: PrintLanguage;
  report: ReportState;
  /** The settings or the files changed since the report was read. */
  stale: boolean;
  large: boolean;
  /** The page (0 based) that the large dialog opens on. */
  largePage?: number;
  onOpenLarge: (page: number) => void;
  onCloseLarge: () => void;
}

const pt = (n: number): string => `${n}pt`;

/** The factor that fits a page of `paperWidth` points into the box that holds it: measured from the box, so the page follows its size. */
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

/** Lines of text in a block of `height` points: one `div` for each line, as the plan wrapped them, so that the drawing wraps where the file does. */
function Lines({ lines, size = 11, bold = false, italic = false, align = 'left', lineHeight = ROW_POINTS }: { lines: readonly string[]; size?: number; bold?: boolean; italic?: boolean; align?: 'left' | 'center' | 'right'; lineHeight?: number }) {
  return (
    <>
      {lines.map((l, i) => (
        <div key={i} className={styles.text} data-user-content style={{ height: pt(lineHeight), lineHeight: pt(lineHeight), fontSize: pt(size), fontWeight: bold ? 700 : 400, fontStyle: italic ? 'italic' : 'normal', textAlign: align }}>
          {l === '' ? ' ' : l}
        </div>
      ))}
    </>
  );
}

interface SheetProps {
  plan: PrintPlan;
  page: PlannedPage;
  columns: readonly Column[];
  rows: readonly (readonly Cell[])[];
  numberLikeText: readonly string[];
  print: PrintSettings;
  language: PrintLanguage;
  label: string;
  /** A fixed scale (1 is the paper at 96 dpi), for the large dialog; without it the page fits the width of its box. */
  scale?: number;
  /** A click on the page opens the large dialog on it (the keyboard way is the "Open large" button). */
  onOpen?: () => void;
}

/**
 * One page of the report drawn from the plan at its true size (a point is a CSS pixel), then fitted to its box. The scale, the margins, the
 * widths of the columns, the height of every row and the lines of every cell are the ones that the file states, so the drawing is the page.
 */
function Sheet({ plan, page, columns, rows, numberLikeText, print, language, label, scale, onOpen }: SheetProps) {
  const paper = plan.page;
  const [ref, fitted] = useFit(paper.width);
  const k = scale ?? fitted;
  const boxSize: CSSProperties = scale === undefined ? { aspectRatio: String(paper.width / paper.height) } : { width: (paper.width * 96 * scale) / 72, height: (paper.height * 96 * scale) / 72 };
  const m = MARGIN_POINTS[print.margins];
  const widths = plan.columnWidths.map((w) => columnPoints(w));
  const x0 = widths.slice(0, page.columns.from).reduce((s, w) => s + w, 0);
  const tableWidth = widths.slice(0, plan.tableColumns).reduce((s, w) => s + w, 0);
  const allWidth = widths.reduce((s, w) => s + w, 0);
  const cell = (w: number, h: number, children: ReactNode, extra: CSSProperties = {}, key?: number): ReactNode => (
    <div key={key} className={styles.cell} style={{ width: pt(w), height: pt(h), ...extra }}>
      {children}
    </div>
  );
  const rowOf = (key: string | number, height: number, children: ReactNode): ReactNode => (
    <div key={key} className={styles.row} style={{ height: pt(height) }}>
      {children}
    </div>
  );
  const headerCells = (
    <>
      {columns.map((c, i) => cell(widths[i]!, plan.tableHeaderHeight, <Lines lines={plan.tableHeaderLines[i]!} bold align={c.type === 'number' ? 'right' : 'left'} />, { background: 'var(--paper-fill)' }, i))}
    </>
  );
  const dataRows = [];
  for (let i = page.from; i < page.to; i++) {
    const cells = planRowCells(plan, columns, numberLikeText, rows[i] ?? []);
    dataRows.push(rowOf(i, plan.rowHeights[i]!, cells.map((c, j) => cell(widths[j]!, plan.rowHeights[i]!, <Lines lines={c.lines} align={c.align} />, {}, j))));
  }
  const block = plan.block;
  const blockRows: ReactNode[] = [];
  if (page.block && block) {
    if (plan.sheet.gap !== null) blockRows.push(rowOf('gap', ROW_POINTS, null));
    block.rows.forEach((spec, n) => {
      let content: ReactNode = null;
      if (spec.kind === 'date' && block.dateLine) content = <div style={{ width: pt(allWidth) }}><Lines lines={block.dateLine.lines} italic align="right" /></div>;
      else if (spec.kind !== 'space' && spec.kind !== 'date') {
        content = block.signers.map((s, i) => {
          const left = widths.slice(0, s.from - 1).reduce((sum, w) => sum + w, 0);
          const width = widths.slice(s.from - 1, s.to).reduce((sum, w) => sum + w, 0);
          const lines = spec.kind === 'title' ? s.titleLines : spec.kind === 'line' ? s.lineLines : s.nameLines;
          return (
            <div key={i} className={styles.signer} style={{ left: pt(left), width: pt(width) }}>
              <Lines lines={lines} bold={spec.kind !== 'line'} italic={spec.kind === 'line'} align="center" />
            </div>
          );
        });
      }
      blockRows.push(<div key={`b${n}`} className={`${styles.row} ${styles.blockRow}`} style={{ height: pt(spec.height) }}>{content}</div>);
    });
  }

  return (
    <div ref={ref} className={styles.box} role="img" aria-label={label} data-drawing="print-page" data-scale={k} data-openable={onOpen ? 'true' : undefined} style={boxSize} onClick={onOpen}>
      <div className={styles.paper} aria-hidden="true" style={{ width: pt(paper.width), height: pt(paper.height), transform: `scale(${k})` }}>
        <div className={styles.area} style={{ left: pt(m.side), top: pt(m.topBottom), width: pt(plan.printable.width), height: pt(plan.printable.height) }}>
          <div className={styles.sheet} style={{ width: pt(allWidth), marginLeft: pt(-x0), transform: `scale(${plan.scale / 100})` }}>
            {page.headerLines
              ? (
                <>
                  {plan.headerLines.map((l, i) => (
                    <div key={i} className={styles.row} style={{ height: pt(l.height) }}>
                      <div style={{ width: pt(tableWidth) }}>
                        <Lines lines={l.lines} size={FONT_POINTS[l.size]} bold={l.bold} align={l.align} lineHeight={LINE_POINTS[l.size]} />
                      </div>
                    </div>
                  ))}
                  {plan.headerLines.length > 0 ? rowOf('spacer', ROW_POINTS, null) : null}
                </>
              )
              : null}
            {page.tableHeader ? rowOf('header', plan.tableHeaderHeight, headerCells) : null}
            {dataRows}
            {blockRows}
          </div>
        </div>
        {print.pageNumbers ? <div className={styles.footer} data-user-content>{footerText(language, page.number, plan.pages.length)}</div> : null}
      </div>
    </div>
  );
}

/** The print preview of the Test tab (SPEC 16.1 item 8): the first page and the last page of the report as the file prints them. */
function Phase9PrintPreview({ stepName, sheetName, print, numberLikeText, tokens, language, report, stale, large, largePage = 0, onOpenLarge, onCloseLarge }: PrintPreviewProps) {
  const t = useT();
  const printKey = JSON.stringify(print);
  const tokenKey = JSON.stringify(tokens);
  const numberKey = numberLikeText.join('\u0000');
  const planned = useMemo(() => {
    if (report.status !== 'ready' || report.data.totalRows > MAX_PRINT_ROWS) return null;
    const resolved = resolvedTexts(JSON.parse(printKey) as PrintSettings, { ...(JSON.parse(tokenKey) as Omit<TokenContext, 'rows'>), rows: report.data.totalRows });
    const numberLike = numberKey === '' ? [] : numberKey.split('\u0000');
    const plan = planPrint({ columns: report.data.columns, rows: report.data.rows, numberLikeText: numberLike, print: resolved });
    return { plan, resolved, numberLike };
  }, [report, printKey, tokenKey, numberKey]);

  const pagesOf = (): { first: PlannedPage; last: PlannedPage | null } | null => {
    if (!planned) return null;
    const { pages } = planned.plan;
    return { first: pages[0]!, last: pages.length > 1 ? pages.at(-1)! : null };
  };
  const pages = pagesOf();
  const sheet = (page: PlannedPage, index: number): ReactNode =>
    planned && report.status === 'ready' ? (
      <Sheet plan={planned.plan} page={page} columns={report.data.columns} rows={report.data.rows} numberLikeText={planned.numberLike} print={planned.resolved} language={language} label={t('builder.printPreview.pageLabel', { n: page.number, total: planned.plan.pages.length })} onOpen={() => onOpenLarge(index)} />
    ) : null;
  const body = pages ? (
    <div className={styles.pages}>
      <figure className={styles.figure}>
        {sheet(pages.first, 0)}
        <figcaption>{t('builder.printPreview.first')}</figcaption>
      </figure>
      {pages.last ? (
        <figure className={styles.figure}>
          {sheet(pages.last, planned ? planned.plan.pages.length - 1 : 0)}
          <figcaption>{t('builder.printPreview.last')}</figcaption>
        </figure>
      ) : null}
    </div>
  ) : null;

  let note: ReactNode;
  if (report.status === 'idle') note = <p className={styles.note}>{t('builder.printPreview.noRows')}</p>;
  else if (report.status === 'loading') note = <p className={styles.note} role="status">{t('builder.printPreview.loading')}</p>;
  else if (report.status === 'error') note = <p className={styles.note} role="status">{report.message}</p>;
  else if (!planned) note = <p className={styles.note} role="status">{t('engine.printTooManyRows', { sheet: sheetName, rows: report.data.totalRows.toLocaleString('en-US'), max: MAX_PRINT_ROWS.toLocaleString('en-US') })}</p>;
  else {
    note = (
      <>
        {stale ? <p className={styles.note} role="status">{t('builder.preview.stale')}</p> : null}
        {planned.plan.widthOverflow ? <p className={styles.note} role="status">{t('builder.printPreview.overflow', { n: planned.plan.pages.length })}</p> : null}
        <p className={styles.note}>{t('builder.printPreview.exact', { n: planned.plan.pages.length })}</p>
      </>
    );
  }

  return (
    <section className={styles.block} aria-label={t('builder.printPreview.title')}>
      <div className={styles.titleRow}>
        <strong>{t('builder.printPreview.title')}</strong>
        {pages ? (
          <Button size="sm" icon data-open-large aria-label={t('builder.printPreview.openLarge')} onClick={() => onOpenLarge(0)}>
            <Icon name="maximize" />
          </Button>
        ) : null}
      </div>
      {body}
      {note}
      {large && pages ? (
        <Dialog wide title={t('builder.printPreview.popupTitle', { step: stepName })} onClose={onCloseLarge} actions={<Button onClick={onCloseLarge}>{t('builder.preview.close')}</Button>}>
          {planned && report.status === 'ready' ? (
            <PrintZoomView
              paper={paperPixels(planned.plan.page.width, planned.plan.page.height)}
              pageCount={planned.plan.pages.length}
              initialPage={largePage}
              label={t('builder.printPreview.title')}
              renderPage={(i, scale) => {
                const pg = planned.plan.pages[i]!;
                return <Sheet plan={planned.plan} page={pg} columns={report.data.columns} rows={report.data.rows} numberLikeText={planned.numberLike} print={planned.resolved} language={language} label={t('builder.printPreview.pageLabel', { n: pg.number, total: planned.plan.pages.length })} scale={scale} />;
              }}
            />
          ) : null}
          {note}
        </Dialog>
      ) : null}
    </section>
  );
}

/** The print preview of the Test tab: a layout with a canvas is drawn by the layout editor's page, any other by the page of Phase 9. */
export function PrintPreview(props: PrintPreviewProps) {
  return props.print.canvas ? <CanvasPrintPreview {...props} /> : <Phase9PrintPreview {...props} />;
}
