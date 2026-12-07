import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Checkbox, Chip, CopyField, Dialog, Dropdown, ErrorState, Field, Icon, InfoTip, QuietWarning, TextAreaField } from '../components';
import { errorText, useT } from '../i18n';
import type { MessageKey } from '../i18n';
import type { RefTableView } from '../../store/types';
import { buildRepairText } from '../../engine/flow-io/brief/build-brief';
import { MAX_TEXT_BYTES, TOO_LARGE_MESSAGE } from '../../engine/flow-io/read';
import { COPIED_MS, copyText } from '../components/copy-logic';
import { useStore } from '../store-context';
import { BRIEF_FILE_NAME, briefOf, contentsOf, isLongBrief } from './create-ai-logic';
import type { ContentLine, CreateAiStep } from './create-ai-logic';
import { MAX_CONTEXT_FILES, MAX_REQUEST, MIN_REQUEST, briefFiles, briefTables, canAddFile, headerRowProblem, labelFromFileName, lengthOf, readFileColumns, repeatedColumns, requestProblem, tableColumns, toggleColumn } from './create-ai-context';
import type { ContextFile } from './create-ai-context';
import { ImportErrors, ImportFields, ImportSummaryBlock } from './import-flow-dialog';
import { importFlow, importStateOf, nameProblem } from './import-flow-logic';
import type { ImportState } from './import-flow-logic';
import { todayIso } from './flows-logic';
import styles from './create-ai.module.css';

const STEP_KEYS = ['flows.ai.step1', 'flows.ai.step2', 'flows.ai.step3'] as const satisfies readonly MessageKey[];

/** The step indicator: three numbered steps, the current one marked for assistive technology and the finished ones with a check. */
export function StepIndicator({ current }: { current: 1 | 2 | 3 }) {
  const t = useT();
  return (
    <ol className={styles.steps} aria-label={t('flows.ai.steps')}>
      {STEP_KEYS.map((key, i) => {
        const n = (i + 1) as 1 | 2 | 3;
        const state = n < current ? 'done' : n === current ? 'current' : 'next';
        return (
          <li key={key} className={styles.step} data-state={state} aria-current={n === current ? 'step' : undefined} aria-label={t('flows.ai.stepLabel', { n, name: t(key) })}>
            <span className={styles.mark} aria-hidden="true">
              {state === 'done' ? <Icon name="check" size={16} /> : n}
            </span>
            <span className={styles.stepName}>{t(key)}</span>
          </li>
        );
      })}
    </ol>
  );
}

export interface CreateAiViewProps {
  step: CreateAiStep;
  request: string;
  files: ContextFile[];
  /** The text of the box "Header row" of each file, which may be half typed. */
  headerDrafts: Record<string, string>;
  reading: boolean;
  readFailed: boolean;
  tables: RefTableView[];
  ticked: ReadonlySet<string>;
  onRequest: (text: string) => void;
  onAddFile: (file: File) => void;
  onRemoveFile: (id: string) => void;
  onLabel: (id: string, label: string) => void;
  onSheet: (id: string, sheet: string) => void;
  onHeaderRow: (id: string, text: string) => void;
  onToggleColumn: (id: string, name: string) => void;
  onToggleTable: (id: string) => void;
  onNext: () => void;
  onBack: () => void;
  onClose: () => void;
  /** Step 3: the answer of the AI, and what the check found (`null` before it is run). */
  answer: string;
  answerState: ImportState | null;
  answerFileFailed: boolean;
  name: string;
  nameShown: string | null;
  firstDay: string;
  failure: { what: string; next: string } | null;
  busy: boolean;
  errorsCopied: boolean;
  errorsCopyFailed: boolean;
  onAnswer: (text: string) => void;
  onAnswerFile: (file: File) => void;
  onCheck: () => void;
  onCopyErrors: () => void;
  onName: (name: string) => void;
  onFirstDay: (day: string) => void;
  onCreate: () => void;
}

/** What the dialog "Create with AI" shows in its first two steps (SPEC 20.7 points 1 to 3, DESIGN). */
export function CreateAiView(p: CreateAiViewProps) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const problem = requestProblem(p.request);
  const files = briefFiles(p.files);
  const tables = briefTables(p.tables, p.ticked);
  const brief = p.step === 2 ? briefOf({ request: p.request, files, tables }) : '';
  const contents: ContentLine[] = p.step === 2 ? contentsOf({ request: p.request, files, tables }) : [];

  const valid = p.answerState?.kind === 'valid' ? p.answerState : null;
  const answerInput = useRef<HTMLInputElement>(null);
  const actions =
    p.step === 1 ? (
      <>
        <Button onClick={p.onClose}>{t('flows.ai.cancel')}</Button>
        <Button variant="primary" disabled={problem !== null || p.reading} onClick={p.onNext}>
          {t('flows.ai.next')}
        </Button>
      </>
    ) : p.step === 2 ? (
      <>
        <Button onClick={p.onBack}>{t('flows.ai.back')}</Button>
        <Button variant="primary" onClick={p.onNext}>
          {t('flows.ai.next2')}
        </Button>
      </>
    ) : (
      <>
        <Button onClick={p.onBack} disabled={p.busy}>{t('flows.ai.back')}</Button>
        <Button variant="primary" busy={p.busy} disabled={valid === null || nameProblem(p.name) !== null || p.busy} onClick={p.onCreate}>
          {t('flows.ai.create')}
        </Button>
      </>
    );

  return (
    <Dialog title={t('flows.ai.title')} width={760} onClose={p.onClose} actions={actions}>
      <div className={styles.body} tabIndex={0} role="region" aria-label={t('flows.ai.title')} data-dialog-scroll>
        <StepIndicator current={p.step} />
        {p.step === 1 ? (
          <>
            <TextAreaField
              label={t('flows.ai.request.label')}
              hint={t('flows.ai.request.hint')}
              placeholder={t('flows.ai.request.placeholder')}
              value={p.request}
              rows={5}
              userContent
              onChange={(e) => p.onRequest(e.target.value)}
              note={problem === 'tooShort' ? t('flows.ai.request.tooShort', { min: MIN_REQUEST }) : t('flows.ai.request.count', { n: lengthOf(p.request.trim()), max: MAX_REQUEST })}
              error={problem === 'tooLong' ? t('common.pair', { a: t('flows.ai.request.tooLong'), b: t('flows.ai.request.tooLongNext', { max: MAX_REQUEST }) }) : undefined}
            />
            <div className={styles.contextTitle}>
              <h2 className={styles.h3}>{t('flows.ai.context.title')}</h2>
              <InfoTip label={t('flows.ai.info.label')}>{t('flows.ai.info.body')}</InfoTip>
            </div>
            <section className={styles.group} aria-label={t('flows.ai.files.title')}>
              <h3 className={styles.h4}>{t('flows.ai.files.title')}</h3>
              <p className={styles.text}>{t('flows.ai.files.text', { max: MAX_CONTEXT_FILES })}</p>
              {p.files.map((f) => {
                const draft = p.headerDrafts[f.id] ?? String(f.headerRow);
                const draftBad = headerRowProblem(Number(draft)) || draft.trim() === '';
                const kept = f.columns.filter((c) => !f.leftOut.includes(c)).length;
                const repeated = repeatedColumns(f.columns);
                return (
                  <article key={f.id} className={styles.file} aria-label={f.fileName} data-user-content>
                    <header className={styles.fileHead}>
                      <span className={styles.fileName} data-user-content>
                        {f.fileName}
                      </span>
                      <Button size="sm" variant="ghost" aria-label={t('flows.ai.files.removeLabel', { name: f.fileName })} onClick={() => p.onRemoveFile(f.id)}>
                        {t('flows.ai.files.remove')}
                      </Button>
                    </header>
                    <div className={styles.fileFields}>
                      <Field label={t('flows.ai.files.label')} hint={t('flows.ai.files.labelHint')} userLabel value={f.label} onChange={(e) => p.onLabel(f.id, e.target.value)} />
                      {f.sheets.length > 0 ? (
                        <div className={styles.dropdown}>
                          <span className={styles.small}>{t('flows.ai.files.sheet')}</span>
                          <Dropdown label={t('flows.ai.files.sheet')} userContent width="100%" options={f.sheets.map((s) => ({ value: s, label: s }))} value={f.sheet} onChange={(s) => p.onSheet(f.id, s)} />
                        </div>
                      ) : null}
                      <Field
                        label={t('flows.ai.files.headerRow')}
                        inputMode="numeric"
                        value={draft}
                        error={draftBad ? t('flows.ai.files.headerRowBad') : undefined}
                        onChange={(e) => p.onHeaderRow(f.id, e.target.value)}
                      />
                    </div>
                    {f.columns.length === 0 ? (
                      <p className={styles.text}>{t('flows.ai.files.noColumns')}</p>
                    ) : (
                      <div className={styles.chipRow} role="group" aria-label={t('flows.ai.files.columns', { n: kept })}>
                        {f.columns.map((c) => (
                          <Chip key={c} pressed={!f.leftOut.includes(c)} onClick={() => p.onToggleColumn(f.id, c)}>
                            <span data-user-content>{c}</span>
                          </Chip>
                        ))}
                      </div>
                    )}
                    {f.columns.length > 0 ? <p className={styles.small}>{t('flows.ai.files.columnsNote')}</p> : null}
                    <QuietWarning lines={repeated.map((name) => t('flows.ai.files.repeated', { name }))} />
                  </article>
                );
              })}
              {p.reading ? <span role="status">{t('flows.ai.files.reading')}</span> : null}
              {p.readFailed ? <ErrorState what={t('flows.ai.files.readFailed')} next={t('flows.ai.files.readFailedNext')} /> : null}
              <div>
                <input
                  ref={input}
                  type="file"
                  hidden
                  accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  aria-label={t('flows.ai.files.chooser')}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) p.onAddFile(f);
                  }}
                />
                <Button disabled={!canAddFile(p.files) || p.reading} onClick={() => input.current?.click()}>
                  {t('flows.ai.files.add')}
                </Button>
              </div>
            </section>
            <section className={styles.group} aria-label={t('flows.ai.tables.title')}>
              <h3 className={styles.h4}>{t('flows.ai.tables.title')}</h3>
              <p className={styles.text}>{t('flows.ai.tables.text')}</p>
              {p.tables.length === 0 ? (
                <p className={styles.text}>{t('flows.ai.tables.empty')}</p>
              ) : (
                <ul className={styles.tables}>
                  {p.tables.map((table) => {
                    const columns = tableColumns(table);
                    return (
                      <li key={table.id}>
                        <Checkbox checked={p.ticked.has(table.id)} onChange={() => p.onToggleTable(table.id)}>
                          <span className={styles.tableName} data-user-content>
                            {table.name}
                          </span>
                        </Checkbox>
                        <span className={styles.tableNote}>
                          {table.description === '' ? '' : <span data-user-content>{table.description}. </span>}
                          {columns ? t('flows.ai.tables.columns', { n: columns.length }) : t('flows.ai.tables.noColumns')}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        ) : p.step === 2 ? (
          <>
            <p className={styles.text}>{t('flows.ai.brief.text')}</p>
            <CopyField label={t('flows.ai.brief.title')} value={brief} downloadName={BRIEF_FILE_NAME} />
            {isLongBrief(Array.from(brief).length) ? <QuietWarning lines={[t('flows.ai.brief.long', { n: Array.from(brief).length.toLocaleString('en-US') })]} /> : null}
            <section className={styles.group} aria-label={t('flows.ai.has.title')}>
              <h2 className={styles.h4}>{t('flows.ai.has.title')}</h2>
              <ul className={styles.has}>
                {contents.map((line) => (
                  <li key={line.key}>{t(`flows.ai.has.${line.key}` as MessageKey, line.params)}</li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          <>
            <p className={styles.text}>{t('flows.ai.answer.text')}</p>
            <TextAreaField
              label={t('flows.ai.answer.label')}
              placeholder={t('flows.ai.answer.placeholder')}
              value={p.answer}
              rows={8}
              mono
              userContent
              onChange={(e) => p.onAnswer(e.target.value)}
            />
            <div className={styles.answerBar}>
              <input
                ref={answerInput}
                type="file"
                hidden
                accept=".json,.txt,.md,text/plain,application/json,text/markdown"
                aria-label={t('flows.ai.answer.fileLabel')}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) p.onAnswerFile(f);
                }}
              />
              <Button onClick={() => answerInput.current?.click()}>{t('flows.ai.answer.chooseFile')}</Button>
              <Button disabled={p.answer.trim() === ''} onClick={p.onCheck}>
                {t('flows.ai.answer.check')}
              </Button>
            </div>
            {p.answerFileFailed ? <ErrorState what={t('flows.ai.answer.fileFailed')} next={t('flows.ai.answer.fileFailedNext')} /> : null}
            {p.answerState?.kind === 'errors' ? (
              <>
                <div className={styles.answerBar}>
                  <Button onClick={p.onCopyErrors}>{p.errorsCopied ? t('common.copied') : t('flows.ai.answer.copyErrors')}</Button>
                </div>
                {p.errorsCopyFailed ? <span role="alert">{t('common.copyFailed')}</span> : null}
                <ImportErrors errors={p.answerState.errors} what={t('flows.ai.answer.errorsTitle')} next={t('flows.ai.answer.errorsNext')} />
              </>
            ) : null}
            {valid ? (
              <>
                <span role="status" className={styles.ok}>
                  <Icon name="circle-check" size={16} />
                  {t('flows.ai.answer.ok')}
                </span>
                <ImportSummaryBlock valid={valid} />
                <QuietWarning lines={valid.warnings.map((w) => t('flows.import.warningLine', { step: w.step?.label ?? t('flows.import.wholeFlow'), message: w.message }))} />
                <ImportFields name={p.name} firstDay={p.firstDay} nameShown={p.nameShown} onName={p.onName} onFirstDay={p.onFirstDay} />
                <p className={styles.text}>{t('flows.ai.answer.testNote')}</p>
              </>
            ) : null}
            {p.failure ? <ErrorState what={p.failure.what} next={p.failure.next} /> : null}
          </>
        )}
      </div>
    </Dialog>
  );
}

let nextFileId = 0;

/**
 * The dialog "Create with AI", steps 1 and 2: the person describes the flow and adds the context; the app builds the brief in the browser.
 * Everything typed stays in this component's state: nothing is saved, not on the server and not in the browser storage (SPEC 20.7 point 1).
 */
export function CreateAiDialog({ refTables, onClose }: { refTables: RefTableView[]; onClose: () => void }) {
  const [step, setStep] = useState<CreateAiStep>(1);
  const [request, setRequest] = useState('');
  const [files, setFiles] = useState<ContextFile[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [reading, setReading] = useState(0);
  const [readFailed, setReadFailed] = useState(false);
  const [answer, setAnswer] = useState('');
  const [answerState, setAnswerState] = useState<ImportState | null>(null);
  const [answerFileFailed, setAnswerFileFailed] = useState(false);
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);
  const [firstDay, setFirstDay] = useState(todayIso());
  const [failure, setFailure] = useState<{ what: string; next: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorsCopied, setErrorsCopied] = useState(false);
  const [errorsCopyFailed, setErrorsCopyFailed] = useState(false);
  const store = useStore();
  const navigate = useNavigate();
  const t = useT();
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(copyTimer.current), []);
  const blobs = useRef(new Map<string, File>());
  const latest = useRef(new Map<string, number>()); // a read that is no longer wanted is ignored when it ends

  const patch = (id: string, change: Partial<ContextFile>): void => setFiles((list) => list.map((f) => (f.id === id ? { ...f, ...change } : f)));

  const reread = (id: string, options: { sheet?: string; headerRow?: number }): void => {
    const blob = blobs.current.get(id);
    if (!blob) return;
    const mine = (latest.current.get(id) ?? 0) + 1;
    latest.current.set(id, mine);
    setReading((n) => n + 1);
    readFileColumns(blob, options).then(
      (r) => {
        setReading((n) => n - 1);
        if (latest.current.get(id) !== mine) return;
        patch(id, { sheets: r.sheets, sheet: r.sheet, headerRow: r.headerRow, columns: r.columns, leftOut: [] });
      },
      () => {
        setReading((n) => n - 1);
        if (latest.current.get(id) !== mine) return;
        setReadFailed(true);
      },
    );
  };

  const changeAnswer = (text: string): void => {
    setAnswer(text);
    setAnswerState(null); // the check belongs to the text that was checked
    setFailure(null);
    setErrorsCopied(false);
  };

  const check = (text: string): void => {
    const state =
      new TextEncoder().encode(text).length > MAX_TEXT_BYTES
        ? ({ kind: 'errors', errors: [{ message: TOO_LARGE_MESSAGE }] } as ImportState)
        : importStateOf(text, { refTableNames: refTables.map((r) => r.name) });
    setAnswerState(state);
    setFailure(null);
    setErrorsCopied(false);
    setErrorsCopyFailed(false);
    if (state.kind === 'valid' && !touched) setName(state.fileName);
  };

  const answerFile = (file: File): void => {
    setAnswerFileFailed(false);
    if (file.size > MAX_TEXT_BYTES) {
      changeAnswer('');
      setAnswerState({ kind: 'errors', errors: [{ message: TOO_LARGE_MESSAGE }] });
      return;
    }
    file.text().then(
      (text) => {
        setAnswer(text);
        check(text);
      },
      () => setAnswerFileFailed(true),
    );
  };

  const copyErrors = (): void => {
    if (answerState?.kind !== 'errors') return;
    setErrorsCopyFailed(false);
    void copyText(buildRepairText(answerState.errors)).then((ok) => {
      setErrorsCopied(ok);
      setErrorsCopyFailed(!ok);
      clearTimeout(copyTimer.current);
      if (ok) copyTimer.current = setTimeout(() => setErrorsCopied(false), COPIED_MS);
    });
  };

  const create = async (): Promise<void> => {
    if (answerState?.kind !== 'valid') return;
    if (nameProblem(name) !== null) {
      setTouched(true);
      return;
    }
    setBusy(true);
    setFailure(null);
    const out = await importFlow(store, { name, firstDay, definition: answerState.definition });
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

  const problem = nameProblem(name);
  const nameShown = problem === null ? null : problem === 'empty' ? (touched ? t('flows.createDialog.emptyName') : null) : t('flows.import.nameTooLong');

  const add = (file: File): void => {
    const id = `file-${++nextFileId}`;
    blobs.current.set(id, file);
    setReadFailed(false);
    setFiles((list) => [...list, { id, fileName: file.name, label: labelFromFileName(file.name), sheets: [], sheet: '', headerRow: 1, columns: [], leftOut: [] }]);
    reread(id, {});
  };

  return (
    <CreateAiView
      step={step}
      request={request}
      files={files}
      headerDrafts={drafts}
      reading={reading > 0}
      readFailed={readFailed}
      tables={refTables}
      ticked={ticked}
      onRequest={setRequest}
      onAddFile={add}
      onRemoveFile={(id) => {
        blobs.current.delete(id);
        latest.current.delete(id);
        setFiles((list) => list.filter((f) => f.id !== id));
        setReadFailed(false);
      }}
      onLabel={(id, label) => patch(id, { label })}
      onSheet={(id, sheet) => reread(id, { sheet, headerRow: files.find((f) => f.id === id)?.headerRow ?? 1 })}
      onHeaderRow={(id, text) => {
        setDrafts((d) => ({ ...d, [id]: text }));
        const n = Number(text);
        if (text.trim() !== '' && !headerRowProblem(n)) reread(id, { sheet: files.find((f) => f.id === id)?.sheet, headerRow: n });
      }}
      onToggleColumn={(id, name) => setFiles((list) => list.map((f) => (f.id === id ? toggleColumn(f, name) : f)))}
      onToggleTable={(id) =>
        setTicked((set) => {
          const next = new Set(set);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        })
      }
      onNext={() => setStep(step === 1 ? 2 : 3)}
      onBack={() => setStep(step === 3 ? 2 : 1)}
      onClose={onClose}
      answer={answer}
      answerState={answerState}
      answerFileFailed={answerFileFailed}
      name={name}
      nameShown={nameShown}
      firstDay={firstDay}
      failure={failure}
      busy={busy}
      errorsCopied={errorsCopied}
      errorsCopyFailed={errorsCopyFailed}
      onAnswer={changeAnswer}
      onAnswerFile={answerFile}
      onCheck={() => check(answer)}
      onCopyErrors={copyErrors}
      onName={(n) => {
        setName(n);
        setTouched(true);
      }}
      onFirstDay={setFirstDay}
      onCreate={() => void create()}
    />
  );
}
