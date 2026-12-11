import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { CanvasWarning } from '../../../engine/output/print/canvas/place';
import type { PrintLanguage } from '../../../engine/output/print/language';
import type { PrintSettings } from '../../../engine/output/print/settings';
import type { TokenContext } from '../../../engine/output/print/tokens';
import { Button, Dialog, Switch } from '../../components';
import { useT } from '../../i18n';
import type { MessageKey } from '../../i18n';
import { paperPixels } from '../print-zoom';
import { PrintZoomView } from '../print-zoom-view';
import '../print-paper.css';
import { columnPoints } from '../../../engine/output/print/pagination';
import type { Guide, Handle } from '../../../engine/output/print/canvas/grid';
import { cellAt } from '../../../engine/output/print/canvas/grid';
import { dragRange, edgesOf, gridFor, guidesOf, rangeOf, settle, sheetPoint, startDrag, withRange } from './drag-logic';
import type { DragState } from './drag-logic';
import { checkCanvas } from '../../../engine/output/print/canvas/check';
import { commitText, textOf } from './editor-edit';
import { canRedo, canUndo, live, push, redo, settle as settleStep, startHistory, undo } from './history';
import type { History } from './history';
import type { PrintCanvas } from '../../../engine/output/print/canvas/types';
import { editorPlan, openCanvas, pagesToShow, sampleTable } from './editor-model';
import { ADDABLE, addBlock, addImage, addObject, canDelete, deleteObject, duplicateObject, reorder } from './editor-ops';
import type { Addable } from './editor-ops';
import { readImage } from './image-file';
import type { ImageRefusal } from './image-file';
import { applyKey, keyMove } from './keyboard';
import { objectName, placedText } from './object-name';
import { PropertiesPanel } from './properties-panel';
import { PageView } from './page-view';
import styles from './editor-dialog.module.css';

type Action =
  | { t: 'push'; next: PrintCanvas | ((c: PrintCanvas) => PrintCanvas); key?: string }
  | { t: 'live'; next: PrintCanvas }
  | { t: 'settle'; base: PrintCanvas; next: PrintCanvas }
  | { t: 'undo' }
  | { t: 'redo' };

const same = (a: PrintCanvas, b: PrintCanvas): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);

function reduce(h: History<PrintCanvas>, a: Action): History<PrintCanvas> {
  switch (a.t) {
    case 'push': {
      const next = typeof a.next === 'function' ? a.next(h.present) : a.next;
      return same(next, h.present) ? h : push(h, next, a.key ?? null);
    }
    case 'live':
      return live(h, a.next);
    case 'settle':
      return same(a.next, a.base) ? live(h, a.base) : settleStep(h, a.base, a.next);
    case 'undo':
      return undo(h);
    case 'redo':
      return redo(h);
  }
}

export interface PrintEditorDialogProps {
  /** The name of the sheet, for the title. */
  sheetName: string;
  /** The page setup and the Phase 9 fields, as the group Print layout shows them. */
  print: PrintSettings;
  /** The stored `print.canvas`, if any. */
  storedCanvas: unknown;
  /** The columns of the table. */
  columnNames: readonly string[];
  tokens: Omit<TokenContext, 'rows'>;
  language: PrintLanguage;
  /** Closes the popup without a change. */
  onClose: () => void;
  /** "Apply": the layout as the reader checks it. The owner puts it in the settings and closes the popup. */
  onApply: (canvas: unknown) => void;
}

/**
 * The large popup of the print layout editor (SPEC 22.1). This version only shows: the page drawn from the plan of the file, the grid and all
 * pages on request, the objects with their names and modes, and the warnings of the plan. Nothing changes until "Apply" exists to write it.
 */
export function PrintEditorDialog({ sheetName, print, storedCanvas, columnNames, tokens, language, onClose, onApply }: PrintEditorDialogProps) {
  const t = useT();
  const [grid, setGrid] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const opened = useMemo(() => openCanvas(storedCanvas, print, Math.max(1, columnNames.length)), [storedCanvas, print, columnNames.length]);
  const table = useMemo(() => sampleTable(columnNames, t('builder.printEditor.sampleCell')), [columnNames, t]);
  const [hist, dispatch] = useReducer(reduce, opened.canvas, startHistory);
  const canvas = hist.present;
  const [initial] = useState(() => JSON.stringify(opened.canvas));
  const dirty = JSON.stringify(canvas) !== initial;
  const [applyError, setApplyError] = useState<string | null>(null);
  // Apply stores the objects as the plan places them, and only a layout that the reader accepts: what the popup shows is what the file prints.
  const apply = (): void => {
    // The plan moved some objects (a warning says so); the texts of the plan have their tokens replaced, so only the places are taken from it.
    const placed = {
      objects: canvas.objects.map((o) => {
        const p = plan.objects.find((x) => x.id === o.id);
        if (!p || p.kind !== o.kind) return o;
        if ('cols' in o && 'cols' in p) return { ...o, col: p.col, cols: p.cols, row: p.row, rows: p.rows };
        if ('row' in o && 'row' in p) return { ...o, col: p.col, row: p.row };
        return o;
      }),
    };
    const checked = checkCanvas(JSON.parse(JSON.stringify(placed)) as unknown);
    if (!checked.canvas) {
      const first = checked.problems[0];
      setApplyError(t('builder.printEditor.apply.problem', { problem: first ? `${first.path} ${first.message}` : '' }));
      return;
    }
    setApplyError(null);
    onApply(checked.canvas);
  };
  const [announce, setAnnounce] = useState('');
  // A message that repeats is still read: the text alternates with a zero width space.
  const say = (text: string): void => setAnnounce((old) => (old === text ? `${text}\u200b` : text));
  const [asking, setAsking] = useState(false);
  const setCanvas = (next: PrintCanvas | ((c: PrintCanvas) => PrintCanvas), key?: string): void => dispatch({ t: 'push', next, key });
  const requestClose = (): void => (dirty ? setAsking(true) : onClose());
  const [selected, setSelected] = useState<string | null>(null);
  const model = useMemo(() => editorPlan({ print, canvas, table, tokens, language }), [print, canvas, table, tokens, language]);
  const { plan, pages } = model;
  const edges = useMemo(() => edgesOf(plan.columnWidths.map((w) => columnPoints(w))), [plan.columnWidths]);
  const cells = gridFor(plan.columnWidths.length);
  const [editing, setEditing] = useState<string | null>(null);
  const cancelled = useRef(false);
  const chosen = canvas.objects.find((o) => o.id === selected);
  const blocked = (kind: Addable): string | null => {
    const b = addBlock(canvas, kind);
    return b === null ? null : t(`builder.printEditor.block.${b}` as MessageKey, { n: canvas.objects.length });
  };
  const add = (kind: Addable): void => {
    const a = addObject(canvas, kind, gridFor(model.plan.columnWidths.length), t('builder.printEditor.tool.newText'));
    if (!a) return;
    setCanvas(a.canvas);
    setSelected(a.id);
    const made = a.canvas.objects.find((o) => o.id === a.id);
    if (made) say(t('builder.printEditor.announce.added', { name: objectName(made, model.plan.tableColumns, t) }));
  };
  const remove = (): void => {
    if (!chosen || !canDelete(chosen)) return;
    setCanvas(deleteObject(canvas, chosen.id));
    setSelected(null);
    say(t('builder.printEditor.announce.deleted', { kind: t(`builder.printEditor.kind.${chosen.kind}` as MessageKey) }));
  };
  const duplicate = (): void => {
    if (!chosen) return;
    const a = duplicateObject(canvas, chosen.id, gridFor(model.plan.columnWidths.length));
    if (a) {
      setCanvas(a.canvas);
      setSelected(a.id);
      const made = a.canvas.objects.find((o) => o.id === a.id);
      if (made) say(t('builder.printEditor.announce.copied', { name: objectName(made, model.plan.tableColumns, t) }));
    }
  };
  // Delete and Ctrl+D act on the selected object, unless the person is typing in a field.
  const onKeys = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    const el = e.target as HTMLElement;
    if (el.closest('input, textarea, [role="combobox"], [role="listbox"]')) return;
    const move = keyMove(e.key, e.shiftKey, e.altKey);
    if (move && chosen && el.closest('[data-pick]') && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
      const r = applyKey(canvas, chosen.id, move, gridFor(model.plan.columnWidths.length));
      if (r) {
        setCanvas(r.canvas);
        say(placedText(r.object, model.plan.tableColumns, r.kind === 'resize' ? 'resized' : 'moved', t));
      }
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      e.stopPropagation();
      remove();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      dispatch({ t: 'undo' });
      say(t('builder.printEditor.announce.undone'));
    } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
      e.preventDefault();
      e.stopPropagation();
      dispatch({ t: 'redo' });
      say(t('builder.printEditor.announce.redone'));
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      e.stopPropagation();
      duplicate();
    }
  };
  // A button that was just used can become disabled (Undo at the start of the history), and the focus then falls to the page behind the popup: the shortcuts
  // must still work, so a key that has no target but the page is handled as if it came from the popup.
  useEffect(() => {
    const lost = (e: KeyboardEvent): void => {
      if (e.target === document.body) onKeys(e as unknown as React.KeyboardEvent<HTMLDivElement>);
    };
    document.addEventListener('keydown', lost);
    return () => document.removeEventListener('keydown', lost);
  });
  const startEdit = (id: string): void => {
    cancelled.current = false;
    setSelected(id);
    setEditing(id);
  };
  const [guides, setGuides] = useState<Guide[]>([]);
  const drag = useRef<{ state: DragState; base: typeof canvas; box: HTMLElement; scale: number; key: string; range: ReturnType<typeof rangeOf> } | null>(null);

  const geometry = (box: HTMLElement, scale: number) => {
    const r = box.getBoundingClientRect();
    return { left: r.left, top: r.top, viewScale: scale, planScale: plan.scale, margins: print.margins };
  };
  // A press on an object or on a handle: select it and follow the pointer until it is released. The canvas changes only when the cell of the pointer changes.
  const grab = (e: ReactPointerEvent<HTMLElement>, id: string, handle: Handle | null, scale: number): void => {
    if (e.button !== 0) return;
    const o = canvas.objects.find((x) => x.id === id);
    const box = (e.currentTarget as HTMLElement).closest<HTMLElement>('[data-drawing]');
    if (!o || !box || !rangeOf(o)) return;
    e.stopPropagation();
    setSelected(id);
    const g = geometry(box, scale);
    const state = startDrag(o, handle, sheetPoint(g, e.clientX, e.clientY), edges, cells);
    drag.current = { state, base: canvas, box, scale, key: '', range: rangeOf(o) };
    const move = (ev: PointerEvent): void => {
      const d = drag.current;
      if (!d) return;
      const range = dragRange(d.state, sheetPoint(geometry(d.box, d.scale), ev.clientX, ev.clientY), edges, cells);
      if (!range) return;
      const key = `${range.col},${range.cols},${range.row},${range.rows}`;
      if (key === d.key) return;
      d.key = key;
      d.range = range;
      dispatch({ t: 'live', next: withRange(d.base, d.state.id, range) });
      setGuides(guidesOf(d.base, d.state.id, range, cells));
    };
    const up = (): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const d = drag.current;
      drag.current = null;
      setGuides([]);
      if (d && d.key !== '' && d.range) {
        const next = settle(d.base, d.state.id, d.range, cells);
        dispatch({ t: 'settle', base: d.base, next });
        const o = next.objects.find((x) => x.id === d.state.id);
        if (o) say(placedText(o, model.plan.tableColumns, d.state.handle ? 'resized' : 'moved', t));
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const shown = pagesToShow(pages, showAll);
  const pageLabel = (n: number): string => t('builder.printPreview.pageLabel', { n, total: pages.length });
  const warningsOf = (w: CanvasWarning): string => t(`builder.printEditor.warning.${w.code}` as MessageKey);

  const [imageError, setImageError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const refusalText = (name: string, r: ImageRefusal): string => {
    if (r.code === 'tooLarge') return t('builder.printEditor.image.tooLarge', { name, kb: r.kb, max: r.max });
    if (r.code === 'tooMany') return t('builder.printEditor.image.tooMany', { max: r.max });
    return t(`builder.printEditor.image.${r.code}` as MessageKey, { name });
  };
  // A picture from the file field or dropped on the page: read the bytes, check them against the limits, and add the image at the cell of the drop.
  const takeFile = async (file: File, at: { col: number; row: number } | null): Promise<void> => {
    const result = readImage(new Uint8Array(await file.arrayBuffer()), canvas.objects.filter((o) => o.kind === 'image').length);
    if (!result.ok) {
      setImageError(refusalText(file.name, result.refusal));
      return;
    }
    const a = addImage(canvas, result.image, gridFor(model.plan.columnWidths.length), at);
    if (!a) {
      setImageError(t('builder.printEditor.block.objects', { n: canvas.objects.length }));
      return;
    }
    setImageError(null);
    setCanvas(a.canvas);
    setSelected(a.id);
    const made = a.canvas.objects.find((o) => o.id === a.id);
    if (made) say(t('builder.printEditor.announce.added', { name: objectName(made, model.plan.tableColumns, t) }));
  };
  const onDropFile = (e: React.DragEvent<HTMLDivElement>): void => {
    const file = e.dataTransfer.files[0];
    if (!file) return;
    e.preventDefault();
    const box = e.currentTarget.querySelector<HTMLElement>('[data-drawing]');
    let at: { col: number; row: number } | null = null;
    if (box) {
      const viewScale = Number(box.dataset.scale ?? '1');
      const p = sheetPoint({ left: box.getBoundingClientRect().left, top: box.getBoundingClientRect().top, viewScale, planScale: plan.scale, margins: print.margins }, e.clientX, e.clientY);
      at = cellAt(p.x, p.y, edges, gridFor(plan.columnWidths.length));
    }
    void takeFile(file, at);
  };
  return (
    <Dialog
      wide
      title={t('builder.printEditor.title', { sheet: sheetName })}
      onClose={requestClose}
      actions={
        <>
          <Button onClick={requestClose}>{t('builder.printEditor.cancel')}</Button>
          <Button variant="primary" disabled={!dirty && !opened.converted} data-apply onClick={apply}>{t('builder.printEditor.apply')}</Button>
        </>
      }
    >
      <div className={styles.body} onKeyDown={onKeys}>
        <div className={styles.main}>
          <div className={styles.toolbar} role="toolbar" aria-label={t('builder.printEditor.toolbar')}>
            <div className={styles.tools} role="group" aria-label={t('builder.printEditor.history')}>
              <Button size="sm" data-tool="undo" disabled={!canUndo(hist)} onClick={() => { dispatch({ t: 'undo' }); say(t('builder.printEditor.announce.undone')); }}>{t('builder.printEditor.tool.undo')}</Button>
              <Button size="sm" data-tool="redo" disabled={!canRedo(hist)} onClick={() => { dispatch({ t: 'redo' }); say(t('builder.printEditor.announce.redone')); }}>{t('builder.printEditor.tool.redo')}</Button>
            </div>
            <div className={styles.tools} role="group" aria-label={t('builder.printEditor.toolbar')}>
              {ADDABLE.map((k) => {
                const why = blocked(k);
                return <Button key={k} size="sm" data-add={k} disabled={why !== null} title={why ?? undefined} onClick={() => add(k)}>{t(`builder.printEditor.tool.${k}` as MessageKey)}</Button>;
              })}
              <Button size="sm" data-add="image" disabled={canvas.objects.length >= 60} onClick={() => fileRef.current?.click()}>{t('builder.printEditor.tool.image')}</Button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden data-image-input aria-label={t('builder.printEditor.tool.image')} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void takeFile(f, null); }} />
              <Button size="sm" data-tool="duplicate" disabled={!chosen || chosen.kind === 'table'} onClick={duplicate}>{t('builder.printEditor.tool.duplicate')}</Button>
              <Button size="sm" data-tool="forward" disabled={!chosen} onClick={() => chosen && setCanvas(reorder(canvas, chosen.id, 'forward'))}>{t('builder.printEditor.tool.forward')}</Button>
              <Button size="sm" data-tool="backward" disabled={!chosen} onClick={() => chosen && setCanvas(reorder(canvas, chosen.id, 'backward'))}>{t('builder.printEditor.tool.backward')}</Button>
              <Button size="sm" data-tool="delete" disabled={!chosen || !canDelete(chosen)} title={chosen && !canDelete(chosen) ? t('builder.printEditor.block.tableDelete') : undefined} onClick={remove}>{t('builder.printEditor.tool.delete')}</Button>
            </div>
            <Switch checked={grid} onChange={setGrid}>{t('builder.printEditor.showGrid')}</Switch>
            <Switch checked={showAll} onChange={setShowAll}>{t('builder.printEditor.showAll')}</Switch>
          </div>
          {(['objects', 'pageNumbers'] as const).map((b) => (addBlock(canvas, b === 'objects' ? 'text' : 'pageNumbers') === b ? <p key={b} className={styles.note} role="status">{t(`builder.printEditor.block.${b}` as MessageKey, { n: canvas.objects.length })}</p> : null))}
          {applyError ? <p className={styles.error} role="alert" data-apply-error>{applyError}</p> : null}
          {imageError ? <p className={styles.error} role="alert" data-image-error>{imageError}</p> : null}
          <div className={styles.drop} onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }} onDrop={onDropFile}>
          <PrintZoomView
            showPages={false}
            paper={paperPixels(plan.page.width, plan.page.height)}
            pageCount={1}
            label={t('builder.printEditor.pageArea')}
            renderPage={(_, scale) => (
              <div className={styles.stack}>
                {shown.map((p) => (
                  <div key={p.number}>
                    {showAll ? <p className={styles.label}>{pageLabel(p.number)}</p> : null}
                    <PageView plan={plan} table={model.table} preview={p} margins={print.margins} scale={scale} grid={grid} label={pageLabel(p.number)} selected={selected} onSelect={setSelected} onGrab={(e, id, h) => grab(e, id, h, scale)} guides={guides} editing={editing !== null ? { id: editing, text: textOf(canvas, editing) ?? '' } : null} onEdit={startEdit} onCommit={(id, text) => { if (cancelled.current) return; setCanvas((c) => commitText(c, id, text)); setEditing(null); }} onCancel={() => { cancelled.current = true; setEditing(null); }} editLabel={t('builder.printEditor.props.text')} />
                  </div>
                ))}
              </div>
            )}
          />
          </div>
        </div>
        <aside className={styles.side} aria-label={t('builder.printEditor.objects')}>
          <h3 className={styles.heading}>{t('builder.printEditor.objects')}</h3>
          {plan.objects.length === 0 ? <p className={styles.note}>{t('builder.printEditor.noObjects')}</p> : null}
          <ul className={styles.list}>
            {plan.objects.map((o) => (
              <li key={o.id} className={styles.object} data-object-id={o.id} data-selected={selected === o.id ? 'true' : 'false'}>
                <button type="button" className={styles.pick} data-pick aria-pressed={selected === o.id} onClick={() => { setSelected(o.id); say(t('builder.printEditor.announce.selected', { name: objectName(o, plan.tableColumns, t) })); }} onKeyDown={(e) => { if (e.key === 'Enter' && selected === o.id && o.kind === 'text') { e.preventDefault(); startEdit(o.id); } }}>
                  {objectName(o, plan.tableColumns, t)}
                  {o.kind !== 'table' ? <span className={styles.mode}>{` · ${t(`builder.printEditor.mode.${o.mode}` as MessageKey)}`}</span> : null}
                </button>
                {plan.warnings.filter((w) => w.id === o.id).map((w) => (
                  <div key={w.code} className={styles.warning} role="status">{warningsOf(w)}</div>
                ))}
              </li>
            ))}
          </ul>
          <PropertiesPanel canvas={canvas} selected={selected} tableColumns={plan.tableColumns} onChange={(next, key) => setCanvas(next, key)} />
          {opened.problems.length > 0 ? <p className={styles.note} role="status">{t('builder.printEditor.invalid', { first: opened.problems[0]! })}</p> : opened.converted ? <p className={styles.note}>{t('builder.printEditor.converted')}</p> : null}
          <p className={styles.note}>{t('builder.printEditor.sampleNote')}</p>
        </aside>
        <div className={styles.live} role="status" aria-live="polite" data-announce>{announce}</div>
      </div>
      {asking ? (
        <Dialog
          title={t('builder.printEditor.discard.title')}
          onClose={() => setAsking(false)}
          actions={
            <>
              <Button onClick={() => setAsking(false)}>{t('builder.printEditor.discard.keep')}</Button>
              <Button variant="danger" data-discard onClick={onClose}>{t('builder.printEditor.discard.confirm')}</Button>
            </>
          }
        >
          {t('builder.printEditor.discard.text')}
        </Dialog>
      ) : null}
    </Dialog>
  );
}
