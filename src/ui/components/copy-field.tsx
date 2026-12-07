import { useEffect, useRef, useState } from 'react';
import { download } from '../download';
import { useT } from '../i18n';
import { Button } from './button';
import { COPIED_MS, copyText, countText } from './copy-logic';
import { TextAreaField } from './field';
import styles from './copy-field.module.css';

export interface CopyFieldProps {
  /** The name of the field, for example "The brief for the AI". */
  label: string;
  /** The text. It is read-only and it is the person's own content (never translated). */
  value: string;
  /** The file that "Download as file" writes, for example `flow-brief.md`. */
  downloadName: string;
  rows?: number;
}

/**
 * A read-only text with its length, a "Copy" button (the clipboard; it says "Copied" for two seconds) and a "Download as file" button.
 * Nothing is sent anywhere: the clipboard and the file are made in the browser.
 */
export function CopyField({ label, value, downloadName, rows = 12 }: CopyFieldProps) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const copy = async (): Promise<void> => {
    const ok = await copyText(value);
    setFailed(!ok);
    setCopied(ok);
    if (timer.current) clearTimeout(timer.current);
    if (ok) timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  };

  return (
    <div className={styles.field}>
      <TextAreaField label={label} value={value} readOnly rows={rows} mono userContent onChange={() => undefined} onFocus={(e) => e.currentTarget.select()} />
      <div className={styles.bar}>
        <span className={styles.length}>{t('common.characters', { n: countText(Array.from(value).length) })}</span>
        <span className={styles.buttons}>
          <Button size="sm" onClick={() => void copy()}>
            {copied ? t('common.copied') : t('common.copy')}
          </Button>
          <Button size="sm" onClick={() => download(downloadName, 'text/markdown;charset=utf-8', new TextEncoder().encode(value))}>
            {t('common.downloadFile')}
          </Button>
        </span>
      </div>
      <span role="status" className={styles.status}>
        {copied ? t('common.copied') : ''}
      </span>
      {failed ? <span role="alert" className={styles.failed}>{t('common.copyFailed')}</span> : null}
    </div>
  );
}
