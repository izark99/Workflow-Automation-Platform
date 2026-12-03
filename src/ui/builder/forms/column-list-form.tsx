import { InfoTip } from '../../components';
import { useT } from '../../i18n';
import type { FormProps } from './types';
import styles from './column-pickers.module.css';

/** List columns has no setting: one line says what the output has, and the help is behind an info button (SPEC 19.1, point 5). */
export function ColumnListForm(props: FormProps) {
  const t = useT();
  void props;
  return (
    <div className={styles.line}>
      <p className={styles.note}>{t('builder.columnList.output')}</p>
      <InfoTip label={t('builder.columnList.helpTitle')}>{t('builder.columnList.help')}</InfoTip>
    </div>
  );
}
