import { ALIGNS, MAX_LINE_LENGTH, SIZES } from '../../../engine/output/print/settings';
import type { CanvasObject } from '../../../engine/output/print/canvas/types';
import type { PrintCanvas } from '../../../engine/output/print/canvas/types';
import { Button, Dropdown, Field, Switch, TextAreaField } from '../../components';
import { useT } from '../../i18n';
import type { MessageKey } from '../../i18n';
import { keepShapeSize } from './image-file';
import { MAX_SIGNERS, TOKEN_MENU, addSignerTo, insertToken, modesOf, patchObject, patchSigner, removeSignerFrom } from './editor-edit';
import { objectName } from './object-name';
import styles from './editor-dialog.module.css';

export interface PropertiesPanelProps {
  canvas: PrintCanvas;
  selected: string | null;
  tableColumns: number;
  /** The new canvas; `key` marks the field, so that typing in one field is one step of the undo history. */
  onChange: (next: PrintCanvas, key?: string) => void;
}

/** The properties of the selected object (SPEC 22.1 item 5): the page mode, then the settings of its kind. */
export function PropertiesPanel({ canvas, selected, tableColumns, onChange }: PropertiesPanelProps) {
  const t = useT();
  const o: CanvasObject | undefined = canvas.objects.find((x) => x.id === selected);
  const set = (patch: Record<string, unknown>): void => onChange(patchObject(canvas, o!.id, patch));
  const numbered = (key: MessageKey, n: number): string => t(key, { n });

  return (
    <section className={styles.props} aria-label={t('builder.printEditor.props.title')}>
      <h3 className={styles.heading}>{t('builder.printEditor.props.title')}</h3>
      {!o ? <p className={styles.note}>{t('builder.printEditor.props.none')}</p> : (
        <div className={styles.fields} data-properties-of={o.id}>
          <p className={styles.note}>{objectName(o, tableColumns, t)}</p>
          {modesOf(o).length > 0 ? (
            <div>
              <span className={styles.label}>{t('builder.printEditor.props.mode')}</span>
              <Dropdown
                label={t('builder.printEditor.props.mode')}
                options={modesOf(o).map((m) => ({ value: m, label: t(`builder.printEditor.mode.${m}` as MessageKey) }))}
                value={o.kind === 'table' ? 'first' : o.mode}
                width="100%"
                onChange={(m) => set({ mode: m })}
              />
            </div>
          ) : null}
          {o.kind === 'text' ? (
            <>
              <TextAreaField label={t('builder.printEditor.props.text')} rows={3} maxLength={MAX_LINE_LENGTH} value={o.text} userContent onChange={(e) => onChange(patchObject(canvas, o.id, { text: e.target.value }), `text:${o.id}`)} />
              <div>
                <span className={styles.label}>{t('builder.printEditor.props.token')}</span>
                <Dropdown
                  label={t('builder.printEditor.props.token')}
                  options={TOKEN_MENU.map((k) => ({ value: k, label: k === 'param' ? t('builder.printEditor.tokenNames.param', { token: '{param:key}' }) : `{${k}}` }))}
                  value=""
                  width="100%"
                  onChange={(k) => set({ text: insertToken(o.text, k).text })}
                />
              </div>
              <AlignAndStyle align={o.align} bold={o.bold} size={o.size} onSet={set} />
            </>
          ) : null}
          {o.kind === 'table' ? (
            <>
              <Switch checked={o.repeatHeader} onChange={(repeatHeader) => set({ repeatHeader })}>{t('builder.printEditor.props.repeatHeader')}</Switch>
              <p className={styles.note}>{t('builder.printEditor.props.tableNote')}</p>
            </>
          ) : null}
          {o.kind === 'signatures' ? (
            <>
              {o.signers.map((s, i) => (
                <div key={i} className={styles.signer}>
                  <Field label={numbered('builder.printEditor.props.signerTitle', i + 1)} value={s.title} maxLength={MAX_LINE_LENGTH} onChange={(e) => onChange(patchSigner(canvas, o.id, i, { title: e.target.value }), `signer:${o.id}:${i}:title`)} />
                  <Field label={numbered('builder.printEditor.props.signerLine', i + 1)} value={s.line} maxLength={MAX_LINE_LENGTH} onChange={(e) => onChange(patchSigner(canvas, o.id, i, { line: e.target.value }), `signer:${o.id}:${i}:line`)} />
                  <Field label={numbered('builder.printEditor.props.signerName', i + 1)} value={s.name} maxLength={MAX_LINE_LENGTH} onChange={(e) => onChange(patchSigner(canvas, o.id, i, { name: e.target.value }), `signer:${o.id}:${i}:name`)} />
                  <Button size="sm" disabled={o.signers.length <= 1} onClick={() => onChange(removeSignerFrom(canvas, o.id, i))}>{numbered('builder.printEditor.props.removeSigner', i + 1)}</Button>
                </div>
              ))}
              <div>
                <Button size="sm" disabled={o.signers.length >= MAX_SIGNERS} onClick={() => onChange(addSignerTo(canvas, o.id))}>{t('builder.printEditor.props.addSigner')}</Button>
              </div>
            </>
          ) : null}
          {o.kind === 'pageNumbers' ? (
            <>
              <AlignAndStyle align={o.align} onSet={set} />
              <p className={styles.note}>{t('builder.printEditor.props.footerNote')}</p>
            </>
          ) : null}
          {o.kind === 'image' ? (
            <>
              <Field label={t('builder.printEditor.props.alt')} value={o.alt} maxLength={MAX_LINE_LENGTH} onChange={(e) => onChange(patchObject(canvas, o.id, { alt: e.target.value }), `alt:${o.id}`)} />
              <Switch checked={o.keepShape} onChange={(keepShape) => set({ keepShape })}>{t('builder.printEditor.props.keepShape')}</Switch>
              {(['offsetX', 'offsetY', 'width', 'height'] as const).map((k) => (
                <Field
                  key={k}
                  label={t(`builder.printEditor.props.${k}` as MessageKey)}
                  inputMode="numeric"
                  suffix="px"
                  value={String(o[k])}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isFinite(v) || e.target.value === '') return;
                    if (k === 'width' || k === 'height') {
                      // The shape of the picture is the shape that it has now: the other side follows when the shape is kept.
                      onChange(patchObject(canvas, o.id, o.keepShape ? keepShapeSize(k, v, { width: o.width, height: o.height }) : { [k]: Math.min(2000, Math.max(1, Math.round(v))) }), `${k}:${o.id}`);
                    } else onChange(patchObject(canvas, o.id, { [k]: Math.min(2000, Math.max(0, Math.round(v))) }), `${k}:${o.id}`);
                  }}
                />
              ))}
              <p className={styles.note}>{t('builder.printEditor.image.stored')}</p>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}

interface StyleProps {
  align: (typeof ALIGNS)[number];
  bold?: boolean;
  size?: (typeof SIZES)[number];
  onSet: (patch: Record<string, unknown>) => void;
}

function AlignAndStyle({ align, bold, size, onSet }: StyleProps) {
  const t = useT();
  const alignKey = { left: 'props.alignLeft', center: 'props.alignCenter', right: 'props.alignRight' } as const;
  return (
    <>
      <div>
        <span className={styles.label}>{t('builder.printEditor.props.align')}</span>
        <Dropdown label={t('builder.printEditor.props.align')} options={ALIGNS.map((a) => ({ value: a, label: t(`builder.printEditor.${alignKey[a]}` as MessageKey) }))} value={align} width="100%" onChange={(a) => onSet({ align: a })} />
      </div>
      {bold !== undefined ? <Switch checked={bold} onChange={(b) => onSet({ bold: b })}>{t('builder.printEditor.props.bold')}</Switch> : null}
      {size !== undefined ? (
        <div>
          <span className={styles.label}>{t('builder.printEditor.props.size')}</span>
          <Dropdown label={t('builder.printEditor.props.size')} options={SIZES.map((s) => ({ value: s, label: t(`builder.print.sizes.${s}` as MessageKey) }))} value={size} width="100%" onChange={(s) => onSet({ size: s })} />
        </div>
      ) : null}
    </>
  );
}
