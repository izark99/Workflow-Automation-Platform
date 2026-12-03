import { useT } from '../../i18n';
import type { FormProps } from './types';
import styles from './column-pickers.module.css';

/** List columns has no settings: one line says what the output has (T12.3 adds the tests, the group and the help). */
export function ColumnListForm(props: FormProps) {
  const t = useT();
  void props;
  return <p className={styles.note}>{t('builder.columnList.output')}</p>;
}
