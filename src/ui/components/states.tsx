import type { ReactNode } from 'react';
import { Icon } from './icons';
import styles from './states.module.css';

/** Says what failed and what to do next, next to the place where it failed. Never only a toast. */
export function ErrorState({ what, next, actions }: { what: string; next: string; actions?: ReactNode }) {
  return (
    <div role="alert" className={styles.error}>
      <Icon name="circle-alert" size={20} />
      <div className={styles.errorBody}>
        <span>
          <b>{what}</b> {next}
        </span>
        {actions ? <div className={styles.errorActions}>{actions}</div> : null}
      </div>
    </div>
  );
}
