// Lucian UX/UI Prompt #440 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#440
import type { ReactNode } from 'react';
import { Icon } from './icons';
import styles from './empty-state.module.css';

/** The folder of the element, for the empty Flows list and the empty Reference tables list. */
function Folder() {
  return (
    <svg className={styles.folder} viewBox="0 0 160 120" aria-hidden="true">
      <ellipse className={styles.shadow} cx="80" cy="116" rx="50" ry="5" />
      <path className={styles.spark} d="M138 22l1.8 4.4 4.4 1.8-4.4 1.8-1.8 4.4-1.8-4.4-4.4-1.8 4.4-1.8z" />
      <path className={styles.spark} d="M20 40l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" />
      <path className={styles.spark} d="M128 70l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" />
      <g>
        <path className={styles.back} d="M28 34a8 8 0 0 1 8-8h22a6 6 0 0 1 4.6 2.2l4.6 5.8H124a8 8 0 0 1 8 8v58a8 8 0 0 1-8 8H36a8 8 0 0 1-8-8z" />
        <g className={styles.doc}>
          <rect x="50" y="24" width="60" height="58" rx="6" />
        </g>
        <path className={styles.front} d="M22 56a8 8 0 0 1 8-8h100a8 8 0 0 1 8 8.6l-4.4 44a8 8 0 0 1-8 7.4H34.4a8 8 0 0 1-8-7.4z" />
        <path className={styles.light} d="M30 48h100a8 8 0 0 1 8 8.6l-.3 3H22.1l-.1-3.6A8 8 0 0 1 30 48z" />
      </g>
    </svg>
  );
}

/** An icon (or the folder of the element), a title, one line of text, one action. */
export function EmptyState({ title, text, action, illustration }: { title: string; text: string; action: ReactNode; illustration?: 'folder' }) {
  return (
    <div className={styles.empty}>
      {illustration === 'folder' ? (
        <Folder />
      ) : (
        <span className={styles.icon}>
          <Icon name="inbox" size={24} />
        </span>
      )}
      <span className={styles.title}>{title}</span>
      <span className={styles.muted}>{text}</span>
      {action}
    </div>
  );
}
