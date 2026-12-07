import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, DatePicker, Dialog, ErrorState, Field, QuietWarning } from '../components';
import { errorText, useT } from '../i18n';
import type { MessageKey } from '../i18n';
import { useStore } from '../store-context';
import { todayIso } from './flows-logic';
import { importFlow, limitErrors, nameFromFile, nameProblem, readImportFile } from './import-flow-logic';
import type { ImportState } from './import-flow-logic';
import type { FlowReadError } from '../../engine/flow-io/read';
import styles from './import-flow.module.css';

const sizeLabel = (bytes: number): string => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);


/** The list of errors of a file or of an answer, with "and N more" (SPEC 20.4 point 2). `next` says what to do. */
export function ImportErrors({ errors, what, next }: { errors: FlowReadError[]; what: string; next: string }) {
  const t = useT();
  const { shown, more } = limitErrors(errors);
  return (
    <ErrorState
      what={what}
      next={next}
      actions={
        <ul className={styles.list}>
          {shown.map((e, i) => (
            <li key={i} data-user-content>
              {e.step ? `${e.step.label}: ` : ''}
              {e.message}
            </li>
          ))}
          {more > 0 ? <li>{t('flows.import.moreErrors', { n: more })}</li> : null}
        </ul>
      }
    />
  );
}

/** What a valid flow holds: its name, the number of steps and their kinds, the parameters and the version of the file. */
export function ImportSummaryBlock({ valid }: { valid: Extract<ImportState, { kind: 'valid' }> }) {
  const t = useT();
  return (
    <section className={styles.summary} aria-label={t('flows.import.summaryTitle')}>
      <h2 className={styles.summaryTitle}>{t('flows.import.summaryTitle')}</h2>
      <dl className={styles.facts}>
        <dt>{t('flows.import.summaryName')}</dt>
        <dd data-user-content>{valid.fileName === '' ? t('flows.import.summaryNoName') : valid.fileName}</dd>
        <dt>{t('flows.import.summarySteps')}</dt>
        <dd>{valid.summary.steps}</dd>
        <dt>{t('flows.import.summaryTypes')}</dt>
        <dd>{valid.summary.byType.map((x) => `${t(`builder.step.${x.type}.label` as MessageKey)} × ${x.count}`).join(', ')}</dd>
        <dt>{t('flows.import.summaryParameters')}</dt>
        <dd>{valid.summary.parameters}</dd>
        <dt>{t('flows.import.summaryVersion')}</dt>
        <dd>{valid.summary.schemaVersion}</dd>
      </dl>
    </section>
  );
}

/** The fields "Flow name" and "First day" of a flow that is made from a file or from an AI answer. */
export function ImportFields({ name, firstDay, nameShown, onName, onFirstDay }: { name: string; firstDay: string; nameShown: string | null; onName: (name: string) => void; onFirstDay: (day: string) => void }) {
  const t = useT();
  return (
    <div className={styles.fields}>
      <Field label={t('flows.createDialog.name')} value={name} onChange={(e) => onName(e.target.value)} />
      {nameShown ? <ErrorState what={nameShown} next={t(nameProblem(name) === 'empty' ? 'flows.createDialog.emptyNameNext' : 'flows.import.nameTooLongNext')} /> : null}
      <DatePicker label={t('builder.validFrom')} value={firstDay} onChange={onFirstDay} width={200} />
    </div>
  );
}

export interface ImportFlowViewProps {
  /** The chosen file as `name, size`, or null. */
  file: { name: string; size: number } | null;
  reading: boolean;
  readFailed: boolean;
  state: ImportState;
  name: string;
  firstDay: string;
  nameShown: string | null;
  /** A failure of the import itself: what failed and what to do next. */
  failure: { what: string; next: string } | null;
  busy: boolean;
  onChoose: (file: File) => void;
  onName: (name: string) => void;
  onFirstDay: (day: string) => void;
  onCancel: () => void;
  onImport: () => void;
}

/** What the dialog "Import a flow" shows (SPEC 20.4, DESIGN): no file, a file with errors, or a flow that can be imported. */
export function ImportFlowView(p: ImportFlowViewProps) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const valid = p.state.kind === 'valid' ? p.state : null;
  const canImport = valid !== null && nameProblem(p.name) === null && !p.busy;

  return (
    <Dialog
      title={t('flows.import.title')}
      width={560}
      onClose={p.onCancel}
      actions={
        <>
          <Button onClick={p.onCancel}>{t('flows.import.cancel')}</Button>
          <Button variant="primary" busy={p.busy} disabled={!canImport} onClick={p.onImport}>
            {t('flows.import.confirm')}
          </Button>
        </>
      }
    >
      <div className={styles.body} tabIndex={0} role="region" aria-label={t('flows.import.title')} data-dialog-scroll>
        <div className={styles.row}>
          <input
            ref={input}
            type="file"
            hidden
            accept=".json,.flow.json,application/json"
            aria-label={t('flows.import.fileLabel')}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) p.onChoose(f);
            }}
          />
          <Button onClick={() => input.current?.click()}>{p.file ? t('flows.import.changeFile') : t('flows.import.chooseFile')}</Button>
          <span className={styles.fileName} data-user-content={p.file ? '' : undefined}>
            {p.file ? t('flows.import.fileInfo', { name: p.file.name, size: sizeLabel(p.file.size) }) : t('flows.import.noFile')}
          </span>
        </div>

        {p.reading ? <span role="status">{t('flows.import.reading')}</span> : null}
        {p.readFailed ? <ErrorState what={t('flows.import.readFailed')} next={t('flows.import.readFailedNext')} /> : null}

        {p.state.kind === 'errors' ? <ImportErrors errors={p.state.errors} what={t('flows.import.errorsTitle')} next={t('flows.import.errorsNext')} /> : null}
        {valid ? (
          <>
            <ImportSummaryBlock valid={valid} />
            <QuietWarning lines={valid.warnings.map((w) => t('flows.import.warningLine', { step: w.step?.label ?? t('flows.import.wholeFlow'), message: w.message }))} />
            <ImportFields name={p.name} firstDay={p.firstDay} nameShown={p.nameShown} onName={p.onName} onFirstDay={p.onFirstDay} />
          </>
        ) : null}
        {p.failure ? <ErrorState what={p.failure.what} next={p.failure.next} /> : null}
      </div>
    </Dialog>
  );
}

/** The dialog "Import a flow": the file is read and checked in the browser, and the flow is made with the calls of "Create flow" and "Save draft". */
export function ImportFlowDialog({ refTableNames, onClose }: { refTableNames: readonly string[]; onClose: () => void }) {
  const t = useT();
  const store = useStore();
  const navigate = useNavigate();
  const token = useRef(0); // a read that is no longer wanted is ignored when it ends
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<ImportState>({ kind: 'empty' });
  const [reading, setReading] = useState(false);
  const [readFailed, setReadFailed] = useState(false);
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const [firstDay, setFirstDay] = useState(todayIso());
  const [failure, setFailure] = useState<{ what: string; next: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = (f: File): void => {
    const mine = ++token.current;
    setFile(f);
    setReading(true);
    setReadFailed(false);
    setFailure(null);
    setState({ kind: 'empty' });
    setName(nameFromFile(f.name));
    setTouched(false);
    readImportFile(f, { refTableNames }).then(
      (next) => {
        if (mine !== token.current) return;
        setState(next);
        setReading(false);
      },
      () => {
        if (mine !== token.current) return;
        setReadFailed(true);
        setReading(false);
      },
    );
  };

  const problem = nameProblem(name);
  const nameShown = problem === null ? null : problem === 'empty' ? (touched ? t('flows.createDialog.emptyName') : null) : t('flows.import.nameTooLong');

  const run = async (): Promise<void> => {
    if (state.kind !== 'valid') return;
    if (problem !== null) {
      setTouched(true);
      return;
    }
    setBusy(true);
    setFailure(null);
    const out = await importFlow(store, { name, firstDay, definition: state.definition });
    if (out.ok) {
      navigate(`/flows/${out.flow.id}/versions/1`);
      onClose();
      return;
    }
    setBusy(false);
    if (out.stage === 'create') setFailure({ what: t('flows.createDialog.failed'), next: errorText(out.error) });
    else {
      const left = out.leftover ? ` ${t('flows.import.leftover', { name: out.leftover.name })}` : '';
      setFailure({ what: t('flows.import.saveFailed'), next: `${t('flows.import.saveFailedNext', { reason: errorText(out.error) })}${left}` });
    }
  };

  return (
    <ImportFlowView
      file={file}
      reading={reading}
      readFailed={readFailed}
      state={state}
      name={name}
      firstDay={firstDay}
      nameShown={nameShown}
      failure={failure}
      busy={busy}
      onChoose={choose}
      onName={(n) => {
        setName(n);
        setTouched(true);
      }}
      onFirstDay={setFirstDay}
      onCancel={() => {
        token.current++;
        onClose();
      }}
      onImport={() => void run()}
    />
  );
}
