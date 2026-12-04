// Lucian UX/UI Prompt #039 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#039
import { useLayoutEffect, useRef } from 'react';
import { nextTab } from './tab-keys';
import styles from './segmented.module.css';

export interface SegmentedOption {
  value: string;
  label: string;
}

/** The option that a key moves to (the arrows wrap, Home and End go to the ends), or null when the key does nothing here. */
export function segmentedKey(index: number, count: number, key: string): number | null {
  if (key === 'ArrowDown') return nextTab(index, count, 'ArrowRight');
  if (key === 'ArrowUp') return nextTab(index, count, 'ArrowLeft');
  return nextTab(index, count, key);
}

/**
 * A segmented choice of one option out of a few (SPEC 19.2): the capsule track and the sliding pill of the chips of Lucian element 039, with the
 * semantics of a radio group. The chosen option is the one place in the Tab order; the arrows move to the next option and choose it.
 */
export function Segmented({ label, options, value, onChange, disabled = false }: { label: string; options: SegmentedOption[]; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const group = ref.current;
    if (!group) return;
    const checked = group.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!checked) {
      group.style.setProperty('--o', '0');
      return;
    }
    group.style.setProperty('--x', `${checked.offsetLeft}px`);
    group.style.setProperty('--w', `${checked.offsetWidth}px`);
    group.style.setProperty('--o', '1');
  });
  const chosen = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div ref={ref} role="radiogroup" aria-label={label} className={styles.track}>
      <span className={styles.pill} aria-hidden="true" />
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={i === chosen ? 0 : -1}
          disabled={disabled}
          className={styles.option}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => {
            const to = segmentedKey(i, options.length, e.key);
            if (to === null) return;
            e.preventDefault();
            onChange(options[to]!.value);
            ref.current?.querySelectorAll<HTMLElement>('[role="radio"]')[to]?.focus();
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
