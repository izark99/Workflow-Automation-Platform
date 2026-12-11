import { ALIGNS, MARGINS, ORIENTATIONS, PAPERS, SIZES } from '../../../engine/output/print/settings';
import type { Align } from '../../../engine/output/print/settings';
import { Button, Dialog, Dropdown, Field, Icon, InfoTip, Switch } from '../../components';
import type { IconName } from '../../components';
import { useState } from 'react';
import { getLocale, useT } from '../../i18n';
import type { MessageKey } from '../../i18n';
import { PrintEditorDialog } from '../print-editor/editor-dialog';
import { Bind } from '../parameter-control/bind';
import { SectionLabel } from './column-pickers';
import { MAX_HEADER_LINES, MAX_SIGNERS, addHeaderLine, addSigner, applyCanvas, displayPrint, hasCanvas, hasPrintErrors, patchLine, patchSigner, printErrors, removeLine, removeSigner, resetCanvas, setField, switchPrint, tokenList } from './print-logic';
import type { RawPrint } from './print-logic';
import type { PrintValue } from './print-logic';
import styles from './column-pickers.module.css';
import own from './print-group.module.css';

export interface PrintGroupProps {
  value: PrintValue;
  /** The keys of the parameters of the flow, for the `{param:key}` tokens. */
  parameterKeys: readonly string[];
  readOnly: boolean;
  onChange: (next: PrintValue) => void;
  /** The path of the layout in the settings of the step, for the parameter control of its fields: `print`, or `sheets.0.print` for a sheet. */
  path?: string;
  /** The columns of the table, when the step knows them: the group then offers "Edit layout". */
  columnNames?: readonly string[] | null;
  /** The name of the sheet, for the title of the editor. */
  sheetName?: string;
}

const ALIGN_ICONS: Record<Align, IconName> = { left: 'align-left', center: 'align-center-h', right: 'align-right' };

/** One labelled dropdown of a fixed list. */
function Choice<T extends string>({ label, prefix, list, value, onChange, disabled, min }: { label: string; prefix: string; list: readonly T[]; value: T; onChange: (v: T) => void; disabled: boolean; min?: number}) {
  const t = useT();
  return (
    <div className={styles.cell} style={min ? { minWidth: min, flex: `1 1 ${min}px` } : undefined}>
      <span className={styles.label}>{label}</span>
      <Dropdown label={label} options={list.map((x) => ({ value: x, label: t(`${prefix}.${x}` as MessageKey) }))} value={value} disabled={disabled} width="100%" onChange={(v) => onChange(v as T)} />
    </div>
  );
}

/**
 * The group "Print layout" of an Output step (xlsx): the switch, and when it is on the page, the header lines and the signatures
 * (DESIGN "Print layout"). Every change gives the whole layout back; the form decides whether it is valid enough to be saved.
 */
export function PrintGroup({ value, parameterKeys, readOnly, onChange, path = 'print', columnNames = null, sheetName = '' }: PrintGroupProps) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const canvased = hasCanvas(value);
  // The layout as the group shows it (a bound field as the placeholder of its field), and the stored layout that the edits are made on.
  const shown = displayPrint(value);
  const p = shown?.enabled === true ? shown : null;
  const raw: RawPrint = value ?? {};
  const change = (next: RawPrint): void => onChange(next);
  const errors = p ? printErrors(p, parameterKeys) : null;
  const today = new Date().toISOString().slice(0, 10);
  const numbered = (label: string, n: number): string => t('common.numbered', { label, n });

  return (
    <div role="group" aria-label={t('builder.print.title')} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <span className={styles.labelRow} style={{ marginBottom: 0 }}>
        <Switch checked={shown?.enabled === true} disabled={readOnly} onChange={(next) => onChange(switchPrint(value, next))}>
          {t('builder.print.title')}
        </Switch>
        <InfoTip label={t('builder.print.title')}>{t('builder.print.hint')}</InfoTip>
      </span>
      {p && errors ? (
        <>
          {(
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button size="sm" data-edit-layout disabled={readOnly} onClick={() => setEditing(true)}>{t('builder.printEditor.button')}</Button>
                {canvased ? <Button size="sm" data-reset-layout disabled={readOnly} onClick={() => setResetting(true)}>{t('builder.printEditor.reset')}</Button> : null}
              </div>
              {canvased ? <p className={styles.note} data-edited>{t('builder.printEditor.edited')}. {t('builder.printEditor.editedHint')}</p> : null}
              {canvased ? null : <p className={styles.note}>{t('builder.printEditor.buttonHint')}</p>}
            </div>
          )}
          <section aria-label={t('builder.print.page')} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <SectionLabel label={t('builder.print.page')} flush />
            <div className={styles.line}>
              <Choice label={t('builder.print.paper')} prefix="builder.print.papers" list={PAPERS} value={p.paper} disabled={readOnly} onChange={(paper) => change(setField(raw, 'paper', paper))} />
              <Choice label={t('builder.print.orientation')} prefix="builder.print.orientations" list={ORIENTATIONS} value={p.orientation} disabled={readOnly} onChange={(orientation) => change(setField(raw, 'orientation', orientation))} />
            </div>
            <Choice label={t('builder.print.margins')} prefix="builder.print.marginsList" list={MARGINS} value={p.margins} disabled={readOnly} onChange={(margins) => change(setField(raw, 'margins', margins))} />
            <Switch checked={p.fitWidth} disabled={readOnly} onChange={(fitWidth) => change(setField(raw, 'fitWidth', fitWidth))}>{t('builder.print.fitWidth')}</Switch>
            <Switch checked={p.repeatHeader} disabled={readOnly || canvased} onChange={(repeatHeader) => change(setField(raw, 'repeatHeader', repeatHeader))}>{t('builder.print.repeatHeader')}</Switch>
            <Switch checked={p.pageNumbers} disabled={readOnly || canvased} onChange={(pageNumbers) => change(setField(raw, 'pageNumbers', pageNumbers))}>{t('builder.print.pageNumbers')}</Switch>
          </section>

          {canvased ? null : <section aria-label={t('builder.print.headerLines')} style={{ display: 'flex', flexDirection: 'column' }}>
            <SectionLabel label={t('builder.print.headerLines')} hint={t('builder.print.tokensHint', { tokens: tokenList(), paramToken: '{param:key}' })} flush />
            {p.header.map((line, i) => (
              <div key={i} className={styles.rowCard}>
                <div className={styles.line}>
                  <div className={styles.grow}>
                    <Bind name={`${path}.header.${i}.text`} label={numbered(t('builder.print.lineText'), i + 1)}>
                      <Field label={numbered(t('builder.print.lineText'), i + 1)} value={line.text} disabled={readOnly} error={errors.header[i]} onChange={(e) => change(patchLine(raw, i, { text: e.target.value }))} />
                    </Bind>
                  </div>
                  <Button icon disabled={readOnly} aria-label={numbered(t('builder.print.removeLine'), i + 1)} onClick={() => change(removeLine(raw, i))}>
                    <Icon name="x" />
                  </Button>
                </div>
                <div className={styles.line} style={{ flexWrap: 'wrap', alignItems: 'center' }}>
                  <div role="group" aria-label={numbered(t('builder.print.align'), i + 1)} className={own.aligns}>
                    {ALIGNS.map((a) => (
                      <Button key={a} icon size="sm" aria-pressed={line.align === a} disabled={readOnly} aria-label={t(`builder.print.aligns.${a}` as MessageKey, { n: i + 1 })} onClick={() => change(patchLine(raw, i, { align: a }))}>
                        <Icon name={ALIGN_ICONS[a]} />
                      </Button>
                    ))}
                  </div>
                  <Switch checked={line.bold} disabled={readOnly} onChange={(bold) => change(patchLine(raw, i, { bold }))}>{numbered(t('builder.print.bold'), i + 1)}</Switch>
                  <Choice label={numbered(t('builder.print.size'), i + 1)} prefix="builder.print.sizes" list={SIZES} value={line.size} disabled={readOnly} min={120} onChange={(size) => change(patchLine(raw, i, { size }))} />
                </div>
              </div>
            ))}
            <div style={{ paddingTop: 8 }}>
              <Button size="sm" disabled={readOnly || p.header.length >= MAX_HEADER_LINES} onClick={() => change(addHeaderLine(raw))}>{t('builder.print.addLine')}</Button>
              {p.header.length >= MAX_HEADER_LINES ? <p className={styles.note} role="status">{t('builder.print.limitLines', { n: MAX_HEADER_LINES })}</p> : null}
            </div>
          </section>}

          {canvased ? null : <section aria-label={t('builder.print.signatures')} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <SectionLabel label={t('builder.print.signatures')} flush />
            <Bind name={`${path}.dateLine`} label={t('builder.print.dateLine')}>
              <Field label={t('builder.print.dateLine')} hint={t('builder.print.dateLineHint', { example: 'Hà Nội, ngày {day} tháng {month} năm {year}' })} value={p.dateLine} disabled={readOnly} error={errors.dateLine} onChange={(e) => change(setField(raw, 'dateLine', e.target.value))} />
            </Bind>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {p.signers.map((s, i) => (
                <div key={i} className={styles.rowCard}>
                  <div className={styles.line}>
                    <div className={styles.grow}>
                      <Bind name={`${path}.signers.${i}.title`} label={numbered(t('builder.print.signerTitle'), i + 1)}>
                        <Field label={numbered(t('builder.print.signerTitle'), i + 1)} value={s.title} disabled={readOnly} error={errors.signers[i]?.title} onChange={(e) => change(patchSigner(raw, i, { title: e.target.value }))} />
                      </Bind>
                    </div>
                    <Button icon disabled={readOnly} aria-label={numbered(t('builder.print.removeSigner'), i + 1)} onClick={() => change(removeSigner(raw, i))}>
                      <Icon name="x" />
                    </Button>
                  </div>
                  <Bind name={`${path}.signers.${i}.line`} label={numbered(t('builder.print.signerLine'), i + 1)}>
                    <Field label={numbered(t('builder.print.signerLine'), i + 1)} value={s.line} disabled={readOnly} error={errors.signers[i]?.line} onChange={(e) => change(patchSigner(raw, i, { line: e.target.value }))} />
                  </Bind>
                  <Bind name={`${path}.signers.${i}.name`} label={numbered(t('builder.print.signerName'), i + 1)}>
                    <Field label={numbered(t('builder.print.signerName'), i + 1)} value={s.name} disabled={readOnly} error={errors.signers[i]?.name} onChange={(e) => change(patchSigner(raw, i, { name: e.target.value }))} />
                  </Bind>
                </div>
              ))}
              <div style={{ paddingTop: 8 }}>
                <Button size="sm" disabled={readOnly || p.signers.length >= MAX_SIGNERS} onClick={() => change(addSigner(raw))}>{t('builder.print.addSigner')}</Button>
                {p.signers.length >= MAX_SIGNERS ? <p className={styles.note} role="status">{t('builder.print.limitSigners', { n: MAX_SIGNERS })}</p> : null}
              </div>
            </div>
          </section>}
        </>
      ) : null}
      {editing && p ? (
        <PrintEditorDialog
          sheetName={sheetName}
          print={p}
          storedCanvas={raw.canvas}
          columnNames={columnNames && columnNames.length > 0 ? columnNames : [1, 2, 3].map((n) => t('builder.printEditor.sampleColumn', { n }))}
          tokens={{ effectiveDate: today, runDate: today, flow: '', params: {} }}
          language={getLocale() === 'vi' ? 'vi' : 'en'}
          onClose={() => setEditing(false)}
          onApply={(canvas) => {
            onChange(applyCanvas(raw, canvas));
            setEditing(false);
          }}
        />
      ) : null}
      {resetting ? (
        <Dialog
          title={t('builder.printEditor.resetTitle')}
          onClose={() => setResetting(false)}
          actions={
            <>
              <Button onClick={() => setResetting(false)}>{t('builder.printEditor.resetKeep')}</Button>
              <Button variant="danger" data-reset-confirm onClick={() => { onChange(resetCanvas(raw)); setResetting(false); }}>{t('builder.printEditor.resetConfirm')}</Button>
            </>
          }
        >
          {t('builder.printEditor.resetText')}
        </Dialog>
      ) : null}
    </div>
  );
}

export { hasPrintErrors, printErrors };
