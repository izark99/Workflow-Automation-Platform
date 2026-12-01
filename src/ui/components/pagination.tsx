// Lucian UX/UI Prompt #449 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#449
import { useLayoutEffect, useRef } from 'react';
import { Icon } from './icons';
import { pageWindow } from './page-window';
import styles from './pagination.module.css';

export interface PaginationProps {
  /** Names the navigation for assistive technology. */
  label: string;
  /** The current page, 0-based. */
  page: number;
  pages: number;
  onPage: (page: number) => void;
  previousLabel: string;
  nextLabel: string;
}

/** Arrows and numbered pages (7 slots at most) on a track; one pill slides to the current page. The page numbers are written 1-based. */
export function Pagination({ label, page, pages, onPage, previousLabel, nextLabel }: PaginationProps) {
  const slots = useRef<HTMLDivElement>(null);
  const numbers = pageWindow(page, pages);
  // The pill takes the place of the current page (a number is 32 px wide with a 2 px gap).
  useLayoutEffect(() => {
    const at = pageWindow(page, pages).indexOf(page);
    slots.current?.style.setProperty('--x', `${Math.max(at, 0) * 34}px`);
  });
  return (
    <nav aria-label={label} className={styles.nav}>
      <button type="button" className={styles.arrow} aria-label={previousLabel} disabled={page <= 0} onClick={() => onPage(page - 1)}>
        <Icon name="chevron-left" size={16} />
      </button>
      <div className={styles.slots} ref={slots}>
        <span className={styles.pill} aria-hidden="true" />
        {numbers.map((slot, i) =>
          slot === 'gap' ? (
            <span key={`gap-${i}`} className={styles.gap} aria-hidden="true">
              …
            </span>
          ) : (
            <button key={slot} type="button" className={styles.number} aria-current={slot === page ? 'page' : undefined} onClick={() => onPage(slot)}>
              {slot + 1}
            </button>
          ),
        )}
      </div>
      <button type="button" className={styles.arrow} aria-label={nextLabel} disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
        <Icon name="chevron-right" size={16} />
      </button>
    </nav>
  );
}
