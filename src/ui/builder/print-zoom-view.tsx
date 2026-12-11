import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { Button, Dropdown, Icon } from '../components';
import { useT } from '../i18n';
import { canZoomIn, canZoomOut, levelLabel, resolveScale, stepScale, wheelScale, zoomAround } from './print-zoom';
import type { Size, ZoomMode } from './print-zoom';
import styles from './print-zoom-view.module.css';

/** The space around the page inside the scrolling region, in pixels. */
export const ZOOM_PADDING = 22;
/** The pointer moves this far, in pixels, before a press becomes a pan. */
const PAN_THRESHOLD = 4;

export interface PrintZoomViewProps {
  /** The paper in pixels at 96 dpi. */
  paper: Size;
  pageCount: number;
  /** The page to show first (0 based). */
  initialPage?: number;
  /** Draws page `index` at `scale` (1 is the paper at 96 dpi). */
  renderPage: (index: number, scale: number) => ReactNode;
  /** The name of the scrolling region. */
  label: string;
  /** Show the page stepper (default). The layout editor draws its own pages and hides it. */
  showPages?: boolean;
}

const LEVEL_OPTIONS = [50, 75, 100, 125, 150, 200, 300, 400];

/**
 * The large print preview (SPEC 17.1): one page at a time, a zoom bar and a page stepper. The mode (a fit or a fixed level) is kept apart
 * from the scale, so a fit follows the size of the dialog and the level stays when the page changes. The level is not saved.
 */
export function PrintZoomView({ paper, pageCount, initialPage = 0, renderPage, label, showPages = true }: PrintZoomViewProps) {
  const t = useT();
  const regionRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<ZoomMode>({ kind: 'fit-width' });
  const [page, setPage] = useState(() => Math.min(Math.max(0, initialPage), Math.max(0, pageCount - 1)));
  const [area, setArea] = useState<Size>({ width: 900, height: 500 });
  const [announce, setAnnounce] = useState('');
  const [panning, setPanning] = useState(false);
  const [canPan, setCanPan] = useState(false);
  const anchor = useRef<{ x: number; y: number; from: number } | null>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);

  const scale = resolveScale(mode, area, paper, ZOOM_PADDING);
  const scaleRef = useRef(scale);
  useLayoutEffect(() => {
    scaleRef.current = scale;
  }, [scale]);

  useLayoutEffect(() => {
    const el = regionRef.current;
    if (!el) return;
    const measure = (): void => setArea({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const el = regionRef.current;
    if (el) setCanPan(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
  }, [scale, area, page]);

  // After a change of scale around the pointer, move the scroll so the point under the pointer stays under it.
  useLayoutEffect(() => {
    const el = regionRef.current;
    const a = anchor.current;
    if (!el || !a) return;
    anchor.current = null;
    const next = zoomAround({ x: el.scrollLeft, y: el.scrollTop }, { x: a.x - ZOOM_PADDING, y: a.y - ZOOM_PADDING }, a.from, scale);
    el.scrollLeft = next.x;
    el.scrollTop = next.y;
  }, [scale]);

  const setLevel = useCallback((next: ZoomMode, around?: { x: number; y: number }) => {
    if (around) anchor.current = { ...around, from: scaleRef.current };
    setMode(next);
    const s = resolveScale(next, area, paper, ZOOM_PADDING);
    setAnnounce(t('builder.printPreview.zoomLive', { n: levelLabel(s) }));
  }, [area, paper, t]);

  const center = (): { x: number; y: number } => ({ x: area.width / 2, y: area.height / 2 });
  const zoomStep = (direction: 1 | -1, around?: { x: number; y: number }): void => {
    const next = stepScale(scaleRef.current, direction);
    if (next === scaleRef.current) return;
    setLevel({ kind: 'fixed', scale: next }, around ?? center());
  };

  // Ctrl and the wheel (a pinch on a trackpad arrives the same way) zoom around the pointer; the listener must not be passive.
  const wheelState = useRef({ setLevel });
  useLayoutEffect(() => {
    wheelState.current = { setLevel };
  }, [setLevel]);
  useEffect(() => {
    const el = regionRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent): void => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const next = wheelScale(scaleRef.current, e.deltaY, e.deltaMode);
      if (next === scaleRef.current) return;
      const box = el.getBoundingClientRect();
      wheelState.current.setLevel({ kind: 'fixed', scale: next }, { x: e.clientX - box.left, y: e.clientY - box.top });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const goTo = (n: number): void => {
    const next = Math.min(Math.max(0, n), pageCount - 1);
    setPage(next);
    if (next !== page) setAnnounce(t('builder.printPreview.pageLabel', { n: next + 1, total: pageCount }));
    const el = regionRef.current;
    if (el) {
      el.scrollTop = 0;
    }
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') zoomStep(1);
    else if (e.key === '-' || e.key === '_') zoomStep(-1);
    else if (e.key === '0') setLevel({ kind: 'fit-width' });
    else if (e.key === 'PageDown') goTo(page + 1);
    else if (e.key === 'PageUp') goTo(page - 1);
    else if (e.key === 'Home') goTo(0);
    else if (e.key === 'End') goTo(pageCount - 1);
    else return;
    e.preventDefault();
  };

  const overflows = (): boolean => {
    const el = regionRef.current;
    return !!el && (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight);
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const el = regionRef.current;
    if (!el || e.button !== 0 || !overflows()) return;
    // The pointer is captured only once it has moved, so a plain click still reaches what is under it (an object of the layout editor).
    drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const el = regionRef.current;
    const d = drag.current;
    if (!el || !d) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < PAN_THRESHOLD) return;
      d.moved = true;
      el.setPointerCapture(e.pointerId);
      setPanning(true);
    }
    el.scrollLeft = d.left - (e.clientX - d.x);
    el.scrollTop = d.top - (e.clientY - d.y);
  };
  const endPan = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!drag.current) return;
    const moved = drag.current.moved;
    drag.current = null;
    if (!moved) return;
    regionRef.current?.releasePointerCapture(e.pointerId);
    setPanning(false);
  };

  const levelText = `${levelLabel(scale)} %`;
  const fitValue = mode.kind === 'fit-width' ? 'fit-width' : mode.kind === 'fit-page' ? 'fit-page' : String(levelLabel(scale));
  const options = [
    { value: 'fit-width', label: t('builder.printPreview.fitWidth') },
    { value: 'fit-page', label: t('builder.printPreview.fitPage') },
    ...LEVEL_OPTIONS.map((l) => ({ value: String(l), label: `${l} %` })),
  ];
  const onPick = (value: string): void => {
    if (value === 'fit-width' || value === 'fit-page') setLevel({ kind: value }, center());
    else setLevel({ kind: 'fixed', scale: Number(value) / 100 }, center());
  };

  return (
    <div className={styles.view}>
      <div className={styles.bar}>
        <div className={styles.group} role="group" aria-label={t('builder.printPreview.zoom')}>
          <Button size="sm" icon data-zoom="out" aria-label={t('builder.printPreview.zoomOut')} disabled={!canZoomOut(scale)} onClick={() => zoomStep(-1)}>
            <Icon name="minus" />
          </Button>
          <Dropdown label={t('builder.printPreview.zoomLevel')} buttonLabel={levelText} options={options} value={fitValue} onChange={onPick} width={120} compact />
          <Button size="sm" icon data-zoom="in" aria-label={t('builder.printPreview.zoomIn')} disabled={!canZoomIn(scale)} onClick={() => zoomStep(1)}>
            <Icon name="plus" />
          </Button>
          <Button size="sm" data-zoom="fit" onClick={() => setLevel({ kind: 'fit-page' }, center())}>
            {t('builder.printPreview.fit')}
          </Button>
        </div>
        {showPages ? <div className={styles.group} role="group" aria-label={t('builder.printPreview.pages')}>
          <Button size="sm" data-page="first" disabled={page === 0} onClick={() => goTo(0)}>{t('builder.printPreview.pageFirst')}</Button>
          <Button size="sm" icon data-page="prev" aria-label={t('builder.printPreview.pagePrev')} disabled={page === 0} onClick={() => goTo(page - 1)}>
            <Icon name="chevron-left" />
          </Button>
          <span className={styles.pageText} data-page-text>{t('builder.printPreview.pageLabel', { n: page + 1, total: pageCount })}</span>
          <Button size="sm" icon data-page="next" aria-label={t('builder.printPreview.pageNext')} disabled={page >= pageCount - 1} onClick={() => goTo(page + 1)}>
            <Icon name="chevron-right" />
          </Button>
          <Button size="sm" data-page="last" disabled={page >= pageCount - 1} onClick={() => goTo(pageCount - 1)}>{t('builder.printPreview.pageLast')}</Button>
        </div> : null}
      </div>
      <div
        ref={regionRef}
        className={styles.region}
        role="region"
        tabIndex={0}
        aria-label={label}
        data-pan={canPan ? 'true' : 'false'}
        data-panning={panning ? 'true' : 'false'}
        data-zoom-level={levelLabel(scale)}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPan}
        onPointerCancel={endPan}
      >
        <div className={styles.page} style={{ padding: ZOOM_PADDING }}>{renderPage(page, scale)}</div>
      </div>
      <div className={styles.live} role="status" aria-live="polite">{announce}</div>
    </div>
  );
}
