import type { ReactNode } from 'react';
import styles from './wordmark.module.css';

/** The wordmark of Harold Lucian: the name of the app in sans 800 beside a cyan disc. There is no logo mark. */
export function Wordmark({ children, className }: { children: ReactNode; className?: string }): React.ReactElement {
  return (
    <div className={className ? `${styles.brand} ${className}` : styles.brand}>
      <span className={styles.mark} aria-hidden="true" />
      {children}
    </div>
  );
}
