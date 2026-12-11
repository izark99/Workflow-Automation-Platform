import { useRef, useState } from 'react';
import { Button, Dialog, ErrorState, Field, QuietWarning } from '../components';
import { errorText, formatDate, useT } from '../i18n';
import type { MessageKey, MessageParams } from '../i18n';
import { useStore } from '../store-context';
import type { ReadError, ReadWarning } from '../../engine/reftable-io';
import { importTable, limitErrors, nameFromFile, nameProblem, readTableFile, uniqueName } from './import-table-logic';
import type { TableImportState } from './import-table-logic';
import styles from './import-flow.module.css';

const sizeLabel = (bytes: number): string => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);

type T = (key: MessageKey, params?: MessageParams) => string;

/** One error of the file as a line: where it is (version, row, column, line), then what failed and what to do (SPEC 21.3). */
export function errorLine(e: ReadError, t: T): string {
  const where: string[] = [];
  if (e.position.version !== undefined) where.push(t('refTables.tableImport.pos.version', { version: e.position.version }));
  if (e.position.row !== undefined) where.push(t('refTables.tableImport.pos.row', { row: e.position.row }));
  if (e.position.column !== undefined) where.push(t('refTables.tableImport.pos.column', { column: e.position.column }));
  if (e.position.line !== undefined) where.push(t('refTables.tableImport.pos.line', { line: e.position.line }));
  if (e.position.path !== undefined) where.push(t('refTables.tableImport.pos.path', { path: e.position.path === '' ? t('refTables.tableImport.pos.root') : e.position.path }));
  const text = t(`refTables.tableImport.err.${e.code}` as MessageKey, e.params);
  return where.length > 0 ? `${where.join(', ')}: ${text}` : text;
}

export function warningLine(w: ReadWarning, t: T): string {
  return t(`refTables.tableImport.warn.${w.code}` as MessageKey, w.params);
}

export interface ImportTableViewProps {
  file: { name: string; size: number } | null;
  reading: boolean;
  readFailed: boolean;
  state: TableImportState;
  name: string;
  /** The names of the tables that exist: a taken name is an error. */
  taken: readonly string[];
  /** The name field shows its problem only after the person typed in it. */
  touched: boolean;
  failure: { what: string; next: string } | null;
  busy: boolean;
  onChoose: (file: File) => void;
  onName: (name: string) => void;
  onCancel: () => void;
  onImport: () => void;
}

/** What the dialog "Import table file" shows (SPEC 21.4, DESIGN): no file, a file with errors, or a table that can be imported. */
export function ImportTableView(p: ImportTableViewProps) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const valid = p.state.kind === 'valid' ? p.state : null;
  const problem = nameProblem(p.name, p.taken);
  const canImport = valid !== null && problem === null && !p.busy;
  const shown = problem !== null && (problem !== 'empty' || p.touched) ? problem : null;
  const errors = p.state.kind === 'errors' ? limitErrors(p.state.errors, p.state.errorCount) : null;

  return (
    <Dialog
      title={t('refTables.tableImport.title')}
      width={560}
      onClose={p.onCancel}
      actions={
        <>
          <Button onClick={p.onCancel}>{t('refTables.tableImport.cancel')}</Button>
          <Button variant="primary" busy={p.busy} disabled={!canImport} onClick={p.onImport}>
            {t('refTables.tableImport.confirm')}
          </Button>
        </>
      }
    >
      <div className={styles.body} tabIndex={0} role="region" aria-label={t('refTables.tableImport.title')} data-dialog-scroll>
        <div className={styles.row}>
          <input
            ref={input}
            type="file"
            hidden
            accept=".json,.reftable.json,application/json"
            aria-label={t('refTables.tableImport.fileLabel')}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) p.onChoose(f);
            }}
          />
          <Button onClick={() => input.current?.click()}>{p.file ? t('refTables.tableImport.changeFile') : t('refTables.tableImport.chooseFile')}</Button>
          <span className={styles.fileName} data-user-content={p.file ? '' : undefined} title={p.file ? p.file.name : undefined}>
            {p.file ? t('refTables.tableImport.fileInfo', { name: p.file.name, size: sizeLabel(p.file.size) }) : t('refTables.tableImport.noFile')}
          </span>
        </div>

        {p.reading ? <span role="status">{t('refTables.tableImport.reading')}</span> : null}
        {p.readFailed ? <ErrorState what={t('refTables.tableImport.readFailed')} next={t('refTables.tableImport.readFailedNext')} /> : null}

        {errors ? (
          <ErrorState
            what={t('refTables.tableImport.errorsTitle')}
            next={t('refTables.tableImport.errorsNext')}
            actions={
              <ul className={styles.list}>
                {errors.shown.map((e, i) => (
                  <li key={i} data-user-content>
                    {errorLine(e, t)}
                  </li>
                ))}
                {errors.more > 0 ? <li>{t('refTables.tableImport.moreErrors', { n: errors.more })}</li> : null}
              </ul>
            }
          />
        ) : null}

        {valid ? (
          <>
            <section className={styles.summary} aria-label={t('refTables.tableImport.summaryTitle')}>
              <h2 className={styles.summaryTitle}>{t('refTables.tableImport.summaryTitle')}</h2>
              <dl className={styles.facts}>
                <dt>{t('refTables.tableImport.summaryName')}</dt>
                <dd data-user-content>{valid.summary.name}</dd>
                <dt>{t('refTables.tableImport.summaryDescription')}</dt>
                <dd data-user-content={valid.summary.description === '' ? undefined : ''}>{valid.summary.description === '' ? t('refTables.tableImport.summaryNoDescription') : valid.summary.description}</dd>
                <dt>{t('refTables.tableImport.summaryVersions')}</dt>
                <dd>
                  <ul className={styles.list}>
                    {valid.summary.versions.map((v) => (
                      <li key={v.place}>
                        {t('refTables.tableImport.versionLine', { place: v.place, from: formatDate(v.validFrom), to: v.validTo === null ? t('refTables.tableImport.noEnd') : formatDate(v.validTo), rows: v.rows, columns: v.columns })}
                      </li>
                    ))}
                  </ul>
                </dd>
                <dt>{t('refTables.tableImport.summaryRows')}</dt>
                <dd>{valid.summary.rows.toLocaleString('en-US')}</dd>
              </dl>
            </section>
            <QuietWarning lines={valid.warnings.map((w) => warningLine(w, t))} />
            <div className={styles.fields}>
              <Field label={t('refTables.tableImport.nameLabel')} value={p.name} onChange={(e) => p.onName(e.target.value)} />
              {shown ? (
                <ErrorState
                  what={t(shown === 'empty' ? 'refTables.tableImport.nameEmpty' : shown === 'tooLong' ? 'refTables.tableImport.nameTooLong' : 'refTables.tableImport.nameTaken')}
                  next={t(shown === 'empty' ? 'refTables.tableImport.nameEmptyNext' : shown === 'tooLong' ? 'refTables.tableImport.nameTooLongNext' : 'refTables.tableImport.nameTakenNext')}
                />
              ) : null}
              <p className={styles.fileName} style={{ whiteSpace: 'normal' }}>{t('refTables.tableImport.note')}</p>
            </div>
          </>
        ) : null}
        {p.failure ? <ErrorState what={p.failure.what} next={p.failure.next} /> : null}
      </div>
    </Dialog>
  );
}

/** The dialog "Import table file": the file is read and checked in the browser, and the table is made with the calls of "New table" and "Save changes". */
export function ImportTableDialog({ taken, onClose, onImported }: { taken: readonly string[]; onClose: () => void; onImported: (table: { id: string; name: string }, versions: number) => void }) {
  const t = useT();
  const store = useStore();
  const token = useRef(0); // a read that is no longer wanted is ignored when it ends
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<TableImportState>({ kind: 'empty' });
  const [reading, setReading] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const [failure, setFailure] = useState<{ what: string; next: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = (f: File): void => {
    const mine = ++token.current;
    setFile(f);
    setReading(true);
    setReadFailed(false);
    setFailure(null);
    setState({ kind: 'empty' });
    setName('');
    setTouched(false);
    readTableFile(f).then(
      (next) => {
        if (mine !== token.current) return;
        setState(next);
        // The name of the file is the suggestion (changed to `name (2)` while it is taken); a file without a usable name suggests the name inside it.
        const base = nameFromFile(f.name) || (next.kind === 'valid' ? next.table.name : '');
        setName(base === '' ? '' : uniqueName(base, taken));
        setReading(false);
      },
      () => {
        if (mine !== token.current) return;
        setReadFailed(true);
        setReading(false);
      },
    );
  };

  const run = async (): Promise<void> => {
    if (state.kind !== 'valid') return;
    if (nameProblem(name, taken) !== null) {
      setTouched(true);
      return;
    }
    setBusy(true);
    setFailure(null);
    const out = await importTable(store, { name, table: state.table });
    if (out.ok) {
      onImported(out.table, out.versions);
      return;
    }
    setBusy(false);
    if (out.stage === 'create') setFailure({ what: t('refTables.tableImport.failedCreate'), next: errorText(out.error) });
    else if (out.made) setFailure({ what: t('refTables.tableImport.failedVersions', { name: out.made.name, done: out.made.versionsDone, total: out.made.versionsTotal }), next: t('refTables.tableImport.failedVersionsNext', { name: out.made.name, reason: errorText(out.error) }) });
  };

  return (
    <ImportTableView
      file={file}
      reading={reading}
      readFailed={readFailed}
      state={state}
      name={name}
      taken={taken}
      touched={touched}
      failure={failure}
      busy={busy}
      onChoose={choose}
      onName={(n) => {
        setName(n);
        setTouched(true);
      }}
      onCancel={() => {
        token.current++;
        onClose();
      }}
      onImport={() => void run()}
    />
  );
}
