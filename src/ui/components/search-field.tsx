// Lucian UX/UI Prompt #429 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#429
import type { InputHTMLAttributes } from 'react';
import { Icon } from './icons';
import styles from './search-field.module.css';

type TextProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className' | 'style' | 'id'>;

/** Text input with a search icon inside. It is `type="text"`, so the browser draws no clear button. */
export function SearchField({ label, ...rest }: TextProps & { label: string }) {
  return (
    <label className={styles.search}>
      <Icon name="search" />
      <input {...rest} type="text" className={styles.input} aria-label={label} />
    </label>
  );
}
