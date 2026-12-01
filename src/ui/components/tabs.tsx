// Lucian UX/UI Prompt #416 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#416
import { useId, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { nextTab } from './tab-keys';
import styles from './tabs.module.css';

export interface TabItem {
  id: string;
  label: string;
  /** The label is a text of the user (a sheet name), which is never translated. */
  userContent?: boolean;
}

export interface TabsProps {
  label: string;
  tabs: TabItem[];
  selected: string;
  onSelect: (id: string) => void;
  /** The content of the selected tab. */
  children: ReactNode;
}

/** Tab buttons on a track with a thumb that slides to the selected one. Left and right arrows, Home and End move between tabs. */
export function Tabs({ label, tabs, selected, onSelect, children }: TabsProps) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const was = useRef(-1);
  const at = tabs.findIndex((t) => t.id === selected);
  // The thumb: it takes the place of the selected tab. The edge it moves toward leads (350 ms) and the other catches up (500 ms).
  useLayoutEffect(() => {
    const list = listRef.current;
    const tab = refs.current[at];
    if (!list || !tab) return;
    const forward = was.current < 0 || at >= was.current;
    list.style.setProperty('--tl', was.current < 0 ? '0ms' : forward ? '500ms' : '350ms');
    list.style.setProperty('--tr', was.current < 0 ? '0ms' : forward ? '350ms' : '500ms');
    list.style.setProperty('--l', `${tab.offsetLeft}px`);
    list.style.setProperty('--r', `${list.clientWidth - tab.offsetLeft - tab.offsetWidth}px`);
    was.current = at;
  });
  // The tabs change width when a font loads or the window changes: the thumb takes its place again at once.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === 'undefined') return undefined;
    const watcher = new ResizeObserver(() => {
      const tab = refs.current[at];
      if (!tab) return;
      list.style.setProperty('--tl', '0ms');
      list.style.setProperty('--tr', '0ms');
      list.style.setProperty('--l', `${tab.offsetLeft}px`);
      list.style.setProperty('--r', `${list.clientWidth - tab.offsetLeft - tab.offsetWidth}px`);
    });
    for (const el of refs.current) if (el) watcher.observe(el);
    return () => watcher.disconnect();
  }, [at, tabs.length]);
  const onKey = (e: React.KeyboardEvent, index: number): void => {
    const next = nextTab(index, tabs.length, e.key);
    if (next === null) return;
    e.preventDefault();
    const tab = tabs[next];
    if (tab) onSelect(tab.id);
    refs.current[next]?.focus();
  };
  return (
    <div>
      <div role="tablist" aria-label={label} className={styles.list} ref={listRef}>
        <span className={styles.thumb} aria-hidden="true" />
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${t.id}`}
            aria-selected={t.id === selected}
            aria-controls={`${base}-panel-${t.id}`}
            tabIndex={t.id === selected ? 0 : -1}
            className={styles.tab}
            onClick={() => onSelect(t.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.userContent ? <span data-user-content>{t.label}</span> : t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" key={selected} id={`${base}-panel-${selected}`} aria-labelledby={`${base}-tab-${selected}`} className={styles.panel}>
        {children}
      </div>
    </div>
  );
}
