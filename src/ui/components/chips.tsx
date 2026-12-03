// Lucian UX/UI Prompt #039 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#039
import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Icon } from './icons';
import styles from './chips.module.css';

/** A filter chip: a compact button with a pressed state. */
export function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={pressed} className={styles.chip} onClick={onClick}>
      {pressed ? <Icon name="check" size={16} /> : null}
      {children}
    </button>
  );
}

/** A group of chips on a capsule track: one pill slides under the chip that is pressed. */
export function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const group = ref.current;
    if (!group) return;
    const pressed = group.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!pressed) {
      group.style.setProperty('--o', '0');
      return;
    }
    group.style.setProperty('--x', `${pressed.offsetLeft}px`);
    group.style.setProperty('--w', `${pressed.offsetWidth}px`);
    group.style.setProperty('--o', '1');
  });
  return (
    <div ref={ref} role="group" aria-label={label} className={styles.chips}>
      <span className={styles.pill} aria-hidden="true" />
      {children}
    </div>
  );
}
