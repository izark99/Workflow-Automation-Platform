import { useReportUnsaved } from '../session/unsaved';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { ParameterValue } from '../../engine/flow/parameters';
import type { FlowDefinition, NodeType } from '../../engine/flow/types';
import { Badge, Button, ButtonLink, Dropdown, ErrorState, ToastProvider, useToast } from '../components';
import { canRunFlow, todayIso } from '../screens/flows-logic';
import { downloadFlowFile } from '../flow-export';
import { useLoad, useStore } from '../store-context';
import { useT, errorText } from '../i18n';
import { CopyFlowDialog, DiscardDialog, EditDatesDialog, NewVersionDialog, PublishDialog } from './builder-dialogs';
import { Canvas } from './canvas';
import type { Selection } from './canvas';
import { emptyDefinition } from './graph';
import { useStepClipboard } from './use-step-clipboard';
import { SettingsPanel } from './settings-panel';
import { StepList } from './step-list';
import { dateCheck } from '../../engine/versions';
import { gapLine } from '../date-check';
import { draftRangeProblem, newVersionProblem, suggestStart } from '../screens/versions-logic';
import { canEditFlow, isDirty, publishBlockers, publishSummary, versionOptionLabel } from './version-logic';
import { countRender } from './render-counter';
import { syncOutputSheets } from './forms/output-sheets-logic';
import { announceSheetNotes } from './forms/sheets-notes';
import styles from './builder.module.css';


type Dialogs = 'publish' | 'newVersion' | 'copyFlow' | 'editDates' | null;

/** The flow builder: header bar (64 px), step list (184 px), canvas and settings panel. No sidebar on this screen. */
export function BuilderScreen() {
  const { id = '' } = useParams();
  // Keyed on the flow: another flow (for example a copy) starts with fresh state, not with the data of the one before.
  return (
    <ToastProvider>
      <Builder key={id} />
    </ToastProvider>
  );
}

function Builder() {
  countRender('BuilderScreen');
  const t = useT();
  const { id = '', versionNo = '1' } = useParams();
  const store = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const flow = useLoad((s) => s.getFlow(id));
  const me = useLoad((s) => s.currentUser());
  const refs = useLoad((s) => s.listRefTables());
  const [testFiles, setTestFiles] = useState<Record<string, File>>({});
  // Test values of the parameters. They stay in the browser, like the test files, and are not saved with the flow.
  const [testDate, setTestDate] = useState(todayIso());
  const [testValues, setTestValues] = useState<Record<string, ParameterValue | undefined>>({});
  const version = flow.data?.versions.find((v) => v.versionNo === Number(versionNo));
  const [definition, setDefinitionRaw] = useState<FlowDefinition>(emptyDefinition());
  // Every change of the definition keeps the sheet cards of the Output steps in step with their connections (SPEC 17.2 item 2); opening a version does not.
  const setDefinition = useCallback((next: FlowDefinition): void => {
    const synced = syncOutputSheets(next);
    for (const n of synced.notes) announceSheetNotes(n.stepId, n.notes);
    setDefinitionRaw(synced.definition);
  }, []);
  const [selection, setSelection] = useState<Selection>({ nodes: [], edges: [] });
  const [message, setMessage] = useState<string | null>(null);
  const [addRequest, setAddRequest] = useState<{ type: NodeType; n: number } | null>(null);
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [pendingNav, setPendingNav] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'publish' | 'version' | 'copy' | 'dates' | null>(null);
  const [error, setError] = useState<{ what: string; next: string } | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  // The editable copy starts from the saved version when a flow or a version is opened, not after every save.
  const loadedKey = useRef('');
  useEffect(() => {
    if (!version) return;
    const key = `${id}:${version.versionNo}`;
    if (loadedKey.current === key) return;
    loadedKey.current = key;
    setDefinitionRaw(structuredClone(version.definition) as FlowDefinition);
    setSelection({ nodes: [], edges: [] });
    setError(null);
  }, [id, version]);

  const editable = !!flow.data && canEditFlow(me.data, flow.data);
  const published = version?.status === 'published';
  const readOnly = !editable || published;
  // Ctrl+D, Ctrl+C and Ctrl+V on the selected steps, and the Duplicate button of the settings panel (SPEC 15.2 item 3).
  const stepClipboard = useStepClipboard({
    definition,
    selected: selection.nodes,
    readOnly,
    onChange: setDefinition,
    onSelect: (ids) => setSelection({ nodes: ids, edges: [] }),
    onDone: (kind, count) => toast(t(kind === 'pasted' ? 'builder.stepsPasted' : 'builder.stepsCopied', { n: count })),
  });
  const dirty = !!version && !readOnly && isDirty(definition, version.definition);
  useReportUnsaved(dirty);

  // Closing the tab or reloading with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent): void => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  /** Leaves for another route; with unsaved changes it asks before discarding them. */
  const go = (to: string): void => {
    if (dirty) setPendingNav(to);
    else void navigate(to);
  };
  const guard = (to: string) => (e: MouseEvent<HTMLAnchorElement>): void => {
    if (!dirty) return;
    e.preventDefault();
    setPendingNav(to);
  };

  if (flow.error || (!flow.loading && !version)) {
    return (
      <main style={{ padding: '32px 40px' }}>
        <ErrorState what={t('builder.notFound')} next={t('builder.notFoundNext')} actions={<ButtonLink size="sm" to="/flows">{t('builder.flowsLink')}</ButtonLink>} />
      </main>
    );
  }

  const save = async (): Promise<boolean> => {
    if (!version) return false;
    setBusy('save');
    setError(null);
    try {
      await store.saveFlowVersion(id, version.versionNo, { definition });
      flow.reload();
      // A saved flow that reads a table lets its owner read the table (SPEC 12.1): load the tables again.
      refs.reload();
      return true;
    } catch (e) {
      setError({ what: t('builder.saveFailed'), next: errorText(e) });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const publish = async (): Promise<void> => {
    if (!version || !flow.data) return;
    const blockers = publishBlockers(definition);
    if (blockers) {
      setDialogError(`${t('builder.cannotPublishNext')} ${blockers}`);
      return;
    }
    setBusy('publish');
    setDialogError(null);
    try {
      if (dirty) await store.saveFlowVersion(id, version.versionNo, { definition });
      const before = flow.data;
      const summary = publishSummary(before, version.versionNo);
      await store.publishFlowVersion(id, version.versionNo);
      flow.reload();
      setDialog(null);
      toast(`${t('builder.publishedToast', { n: version.versionNo })} ${summary.ok ? summary.text.split('. ')[0] + '.' : ''}`.trim());
    } catch (e) {
      setDialogError(errorText(e, t('builder.publishFailed')));
    } finally {
      setBusy(null);
    }
  };

  const createVersion = async (validFrom: string): Promise<void> => {
    if (!version) return;
    setBusy('version');
    setDialogError(null);
    try {
      const updated = await store.createFlowVersion(id, { validFrom, copyFrom: version.versionNo });
      const created = Math.max(...updated.versions.map((v) => v.versionNo));
      setDialog(null);
      navigate(`/flows/${id}/versions/${created}`);
      flow.reload();
    } catch (e) {
      setDialogError(errorText(e, t('builder.versionFailed')));
    } finally {
      setBusy(null);
    }
  };

  const saveDates = async (validFrom: string, validTo: string | null): Promise<void> => {
    if (!version) return;
    setBusy('dates');
    setDialogError(null);
    try {
      await store.saveFlowVersion(id, version.versionNo, { validFrom, validTo });
      setDialog(null);
      flow.reload();
      toast(t('builder.datesSaved', { n: version.versionNo }));
    } catch (e) {
      setDialogError(errorText(e, t('builder.datesFailed')));
    } finally {
      setBusy(null);
    }
  };

  const copyFlow = async (name: string): Promise<void> => {
    setBusy('copy');
    setDialogError(null);
    try {
      const copy = await store.copyFlow(id, name);
      setDialog(null);
      navigate(`/flows/${copy.id}/versions/1`);
    } catch (e) {
      setDialogError(errorText(e, t('builder.copyFailed')));
    } finally {
      setBusy(null);
    }
  };

  const versions = [...(flow.data?.versions ?? [])].sort((a, b) => b.versionNo - a.versionNo);
  const summary = flow.data && version ? publishSummary(flow.data, version.versionNo) : undefined;
  // The date check (SPEC 13.3 item 7): the days of this version that a table it reads has no published version for.
  // A person who may not read a table yet sees it with no versions: that says nothing, so those tables are skipped.
  const coverage = version ? { range: { validFrom: version.validFrom, validTo: version.validTo }, skipEmpty: me.data?.role !== 'admin' } : undefined;
  const gaps = coverage ? dateCheck(definition, coverage.range, refs.data ?? [], { skipEmpty: coverage.skipEmpty }) : [];

  return (
    <div className={styles.page}>
      <header className={styles.bar}>
        <Link to="/flows" className={styles.crumb} onClick={guard('/flows')}>
          {t('builder.flowsLink')}
        </Link>
        <span className={styles.slash} aria-hidden="true">
          /
        </span>
        <h1 className={styles.title} data-user-content title={flow.data?.name ?? undefined}>{flow.data?.name ?? ''}</h1>
        {version ? (
          <Dropdown
            label={t('builder.version')}
            options={versions.map((v) => ({ value: String(v.versionNo), label: versionOptionLabel(v) }))}
            value={String(version.versionNo)}
            width={260}
            onChange={(no) => go(`/flows/${id}/versions/${no}`)}
          />
        ) : null}
        {version ? <Badge tone={published ? 'success' : 'accent'} icon={published ? 'circle-check' : 'pencil'}>{published ? t('builder.versionBadgePublished') : t('builder.versionBadgeDraft')}</Badge> : null}
        {dirty ? (
          <span className={styles.dirty} role="status">
            {t('builder.unsaved')}
          </span>
        ) : null}
        <div className={styles.barActions}>
          <ButtonLink to={`/flows/${id}/versions`} onClick={guard(`/flows/${id}/versions`)}>
            {t('builder.versions')}
          </ButtonLink>
          {editable && version && !published ? (
            <>
              <Button morph failed={error !== null} busy={busy === 'save'} disabled={!dirty} onClick={() => void save().then((ok) => ok && toast(t('builder.savedTitle', { n: version.versionNo })))}>
                {busy === 'save' ? t('builder.saving') : t('builder.saveDraft')}
              </Button>
              <Button onClick={() => { setDialogError(null); setDialog('editDates'); }}>
                {t('builder.editDates')}
              </Button>
              <Button onClick={() => { setDialogError(null); setDialog('publish'); }}>
                {t('builder.publish')}
              </Button>
            </>
          ) : null}
          {flow.data && version ? (
            <Dropdown
              label={t('builder.menu.more')}
              iconTrigger="ellipsis"
              width={200}
              options={[{ value: 'export', label: t('builder.menu.exportVersion') }]}
              value=""
              onChange={() => toast(t('common.exported', { name: downloadFlowFile(flow.data!.name, version.versionNo, definition) }))}
            />
          ) : null}
          {flow.data && canRunFlow(flow.data) ? (
            <ButtonLink variant="primary" to={`/flows/${id}/run`} onClick={guard(`/flows/${id}/run`)}>
              {t('builder.run')}
            </ButtonLink>
          ) : (
            <Button variant="primary" disabled>
              {t('builder.run')}
            </Button>
          )}
        </div>
      </header>
      {version && published && editable ? (
        <div className={styles.notice} role="status">
          <span>{t('builder.publishedNotice', { n: version.versionNo })}</span>
          <Button size="sm" onClick={() => { setDialogError(null); setDialog('newVersion'); }}>
            {t('builder.newVersion')}
          </Button>
        </div>
      ) : null}
      {version && me.data && !editable && flow.data ? (
        <div className={styles.notice} role="status">
          <span>{t('builder.noEditNotice')}</span>
          <Button size="sm" onClick={() => { setDialogError(null); setDialog('copyFlow'); }}>
            {t('builder.copyFlow')}
          </Button>
        </div>
      ) : null}
      {error ? (
        <div style={{ padding: 'var(--space-2) var(--space-5)' }}>
          <ErrorState what={error.what} next={error.next} />
        </div>
      ) : null}
      <main className={styles.body}>
        <StepList disabled={readOnly || !version} onAdd={(type) => setAddRequest((r) => ({ type, n: (r?.n ?? 0) + 1 }))} />
        <Canvas
          definition={definition}
          onChange={setDefinition}
          selection={selection}
          onSelect={setSelection}
          message={message}
          onMessage={setMessage}
          readOnly={readOnly}
          addRequest={addRequest}
        />
        <SettingsPanel
          flowName={flow.data?.name ?? ''}
          definition={definition}
          step={selection.nodes.length === 1 ? definition.nodes.find((n) => n.id === selection.nodes[0]) : undefined}
          onChange={setDefinition}
          onDeleted={() => setSelection({ nodes: [], edges: [] })}
          onDuplicate={stepClipboard.duplicate}
          readOnly={readOnly}
          testFiles={testFiles}
          onTestFile={(key, file) => setTestFiles((f) => ({ ...f, [key]: file }))}
          refTables={refs.data ?? []}
          parameterValues={testValues}
          testDate={testDate}
          coverage={coverage}
          onTestDate={setTestDate}
          onParameterValue={(key, value) => setTestValues((v) => ({ ...v, [key]: value }))}
        />
      </main>
      {dialog === 'publish' && version && summary ? (
        <PublishDialog
          versionNo={version.versionNo}
          text={summary.text}
          dirty={dirty}
          busy={busy === 'publish'}
          error={dialogError}
          warnings={gaps.map(gapLine)}
          onConfirm={() => void publish()}
          onCancel={() => setDialog(null)}
        />
      ) : null}
      {dialog === 'newVersion' && version && flow.data ? (
        <NewVersionDialog fromNo={version.versionNo} suggested={suggestStart(flow.data.versions, todayIso())} check={(d) => newVersionProblem(flow.data!.versions, d)} busy={busy === 'version'} error={dialogError} onCreate={(d) => void createVersion(d)} onCancel={() => setDialog(null)} />
      ) : null}
      {dialog === 'editDates' && version && flow.data ? (
        <EditDatesDialog versionNo={version.versionNo} from={version.validFrom} to={version.validTo} check={(f, e) => draftRangeProblem(flow.data!.versions, version.versionNo, f, e)} busy={busy === 'dates'} error={dialogError} onSave={(f, e) => void saveDates(f, e)} onCancel={() => setDialog(null)} />
      ) : null}
      {dialog === 'copyFlow' && flow.data ? (
        <CopyFlowDialog suggested={`${flow.data.name} (copy)`} busy={busy === 'copy'} error={dialogError} onCreate={(n) => void copyFlow(n)} onCancel={() => setDialog(null)} />
      ) : null}
      {pendingNav ? (
        <DiscardDialog
          onStay={() => setPendingNav(null)}
          onDiscard={() => {
            const to = pendingNav;
            setPendingNav(null);
            navigate(to);
          }}
        />
      ) : null}
    </div>
  );
}
