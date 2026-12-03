// Lucian UX/UI Prompt #417 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#417
import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import styles from './sidebar.module.css';

/** The items of the sidebar (or the icon links of the rail), with one pill under the current one that springs when the route changes. */
export function NavGroup({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    const group = ref.current;
    if (!group) return;
    const current = group.querySelector<HTMLElement>('[aria-current="page"]');
    if (!current) {
      group.style.setProperty('--o', '0');
      return;
    }
    group.style.setProperty('--y', `${current.offsetTop}px`);
    group.style.setProperty('--h', `${current.offsetHeight}px`);
    group.style.setProperty('--o', '1');
  }, [pathname, children]);
  return (
    <div ref={ref} className={styles.items}>
      <span className={styles.pill} aria-hidden="true" />
      {children}
    </div>
  );
}
