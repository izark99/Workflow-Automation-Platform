import { createPortal } from 'react-dom';
import { popoverLayer, useFloating } from './floating';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useT, formatDate } from '../i18n';
import { addMonths, dayLabel, monthCells, monthOf, monthTitle, moveDate, weekdays } from './date-logic';
import type { DateKey } from './date-logic';
import { Icon } from './icons';
import { useEscapeLayer } from './layers';
import { useOutsideClose, usePresence } from './popover';
import styles from './date-picker.module.css';

export interface DatePickerProps {
  /** Names the control, for example "Effective date". */
  label: string;
  /** ISO date, `2026-09-30`. */
  value: string;
  onChange: (iso: string) => void;
  /** Pixels, or `'100%'` to fill the space that the parent gives. */
  width?: number | '100%';
  disabled?: boolean;
  /** Starts open, for the components page. */
  defaultOpen?: boolean;
}

const KEYS: DateKey[] = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'];

/** Button showing `30 Sep 2026` and a popover month grid that starts on Monday. Opens upward when there is no room below. */
export function DatePicker({ label, value, onChange, width = 180, disabled = false, defaultOpen = false }: DatePickerProps) {
  const t = useT();
  const [open, setOpen] = useState(defaultOpen);
  const skipFocus = useRef(defaultOpen);
  const [focused, setFocused] = useState(value);
  const [shown, setShown] = useState(() => monthOf(value));
  // The side the month moves to: the grid slides in from it (Lucian element 431). `null` until the month changes.
  const [slide, setSlide] = useState<'next' | 'prev' | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const dialogId = useId();
  const now = new Date();
  const today = `${String(now.getFullYear()).padStart(4, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);
  const popRef = useRef<HTMLDivElement>(null);
  const { mounted, leaving } = usePresence(open);
  const floating = useFloating(rootRef, popRef, mounted);
  useOutsideClose([rootRef, popRef], open, () => close(false));
  useEscapeLayer(open, () => close(true));

  // Focus the focused day after every move.
  useEffect(() => {
    if (skipFocus.current) {
      skipFocus.current = false; // a picker that starts open must not take focus from the page
      return;
    }
    if (open) gridRef.current?.querySelector<HTMLButtonElement>(`[data-iso="${focused}"]`)?.focus();
  }, [open, focused, shown]);

  const monthIndex = (m: { year: number; month: number }): number => m.year * 12 + m.month;
  const show = (iso: string): void => {
    const to = monthOf(iso);
    if (monthIndex(to) !== monthIndex(shown)) setSlide(monthIndex(to) > monthIndex(shown) ? 'next' : 'prev');
    setFocused(iso);
    setShown(to);
  };
  const openPicker = (): void => {
    setSlide(null);
    show(value);
    setOpen(true);
  };
  const pick = (iso: string): void => {
    onChange(iso);
    close(true);
  };
  const step = (delta: number): void => {
    const next = addMonths(shown, delta);
    setSlide(delta > 0 ? 'next' : 'prev');
    setShown(next);
    setFocused(`${String(next.year).padStart(4, '0')}-${String(next.month).padStart(2, '0')}-01`);
  };

  const onKey = (e: React.KeyboardEvent): void => {
    if ((KEYS as string[]).includes(e.key) && (e.target as HTMLElement).dataset.iso) {
      e.preventDefault();
      show(moveDate(focused, e.key as DateKey));
    }
  };

  return (
    <div className={styles.anchor} ref={rootRef} style={width === '100%' ? { display: 'block' } : undefined}>
      <button
        ref={triggerRef}
        type="button"
        className={styles.trigger}
        style={{ width }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-label={t('common.datePicker.change', { label, date: formatDate(value) })}
        disabled={disabled}
        onClick={() => (open ? close(false) : openPicker())}
      >
        <Icon name="calendar" />
        {formatDate(value)}
      </button>
      {mounted && popoverLayer()
        ? createPortal(
        <div
          id={dialogId}
          ref={popRef}
          role="dialog"
          aria-label={t('common.datePicker.choose', { label: label.toLowerCase() })}
          className={`${styles.popover} ${styles.calendar}`}
          style={floating.style}
          data-closing={leaving ? 'true' : undefined}
          aria-hidden={leaving ? 'true' : undefined}
          onKeyDown={onKey}
        >
          <div className={styles.monthRow}>
            <button type="button" className={styles.nav} aria-label={t('common.datePicker.previousMonth')} onClick={() => step(-1)}>
              <Icon name="chevron-left" />
            </button>
            <span className={styles.monthTitle} aria-live="polite">
              {monthTitle(shown)}
            </span>
            <button type="button" className={styles.nav} aria-label={t('common.datePicker.nextMonth')} onClick={() => step(1)}>
              <Icon name="chevron-right" />
            </button>
          </div>
          <div className={styles.weekRow}>
            {weekdays().map((d) => (
              <span key={d} className={styles.weekday} aria-hidden="true">
                {d}
              </span>
            ))}
          </div>
          <div className={`${styles.grid} ${slide === 'next' ? styles.slideNext : slide === 'prev' ? styles.slidePrev : ''}`} key={`${shown.year}-${shown.month}`} ref={gridRef}>
            {monthCells(shown).map((iso, i) =>
              iso === null ? (
                <span key={`blank-${i}`} />
              ) : (
                <button
                  key={iso}
                  type="button"
                  data-iso={iso}
                  className={styles.day}
                  aria-label={dayLabel(iso)}
                  aria-pressed={iso === value}
                  data-today={iso === today ? 'true' : undefined}
                  tabIndex={iso === focused ? 0 : -1}
                  onClick={() => pick(iso)}
                >
                  {Number(iso.slice(8))}
                </button>
              ),
            )}
          </div>
        </div>,
        popoverLayer()!,
      )
        : null}
    </div>
  );
}
