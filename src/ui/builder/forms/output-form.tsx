import { useState } from 'react';
import { withBindingPlaceholders } from '../../../engine/flow/bindable';
import { checkOutputNodes } from '../../../engine/nodes/output';
import { Checkbox, Dropdown, ErrorState, Field } from '../../components';
import { useT, errorText } from '../../i18n';
import type { MessageKey } from '../../i18n';
import { Bind } from '../parameter-control/bind';
import { ColumnList, LoadColumnsBar } from './column-pickers';
import { outputFromSettings, outputMissing, outputToSettings } from './output-logic';
import type { OutputErrors, OutputFormat, OutputValues } from './output-logic';
import { hasOldShape, oldShapeSettings } from './output-sheets-logic';
import { PrintGroup } from './print-group';
import { AddSheetMenu, SheetsGroup } from './sheets-group';
import { displayPrint, hasPrintErrors, printErrors } from './print-logic';
import { SortRows } from './sort-rows';
import type { FormProps } from './types';
import { useSourceColumns } from './use-source-columns';
import styles from './column-pickers.module.css';

/** An Output step with `sheets` (schemaVersion 6): the file and the format, then one card for each sheet (SPEC 17.2). */
function OutputSheetsForm(props: FormProps) {
  const t = useT();
  const { step, definition, onSettings, readOnly } = props;
  const [file, setFile] = useState(typeof step.settings.file === 'string' ? step.settings.file : 'Result');
  const format: OutputFormat = step.settings.format === 'csv' ? 'csv' : 'xlsx';
  return (
    <div className={styles.rowCard} style={{ gap: 16, borderBottom: 0, padding: 0 }}>
      <Bind name="file" label={t('builder.output.file')}>
        <Field
          label={t('builder.output.file')}
          hint={t('builder.output.fileHint')}
          value={file}
          disabled={readOnly}
          error={file.trim() === '' ? t('builder.output.error.fileEmpty') : undefined}
          onChange={(e) => {
            setFile(e.target.value);
            if (e.target.value.trim() !== '') onSettings({ ...step.settings, file: e.target.value.trim() });
          }}
        />
      </Bind>
      <Bind name="format" label={t('builder.output.format')}>
        <div>
          <span className={styles.label}>{t('builder.output.format')}</span>
          <Dropdown
            label={t('builder.output.format')}
            options={(['xlsx', 'csv'] as const).map((f) => ({ value: f, label: t(`builder.output.formats.${f}` as MessageKey) }))}
            value={format}
            disabled={readOnly}
            width="100%"
            onChange={(next) => {
              // One sheet goes back to the settings of one sheet for a csv file; with several sheets the step keeps them and the checks say what to do.
              const old = next === 'csv' ? oldShapeSettings(definition, step.id) : undefined;
              onSettings({ ...(old ?? step.settings), format: next });
            }}
          />
        </div>
      </Bind>
      {format === 'xlsx' ? (
        <SheetsGroup {...props} />
      ) : (
        <p className={styles.note} role="status">
          {t('builder.sheets.csv')}
        </p>
      )}
    </div>
  );
}

/** Output: the file, the sheet, which columns to write, how to sort, and which text columns are written as numbers. */
export function OutputForm(props: FormProps) {
  return hasOldShape(props.step.settings) ? <OutputSingleForm {...props} /> : <OutputSheetsForm {...props} />;
}

/** The Output form of the settings of one sheet at the top (every definition before Phase 10), with "Add sheet" to turn it into cards. */
function OutputSingleForm(props: FormProps) {
  const t = useT();
  const { step, definition, onSettings, readOnly } = props;
  const [v, setV] = useState<OutputValues>(() => outputFromSettings(step.settings));
  const [errors, setErrors] = useState<OutputErrors>({});
  const source = useSourceColumns(props);
  const parameterKeys = (definition.parameters ?? []).map((p) => p.key);
  const names = source.columns ? source.columns.map((c) => c.name) : null;

  const apply = (next: OutputValues): void => {
    setV(next);
    const r = outputToSettings(next, step.settings);
    setErrors(r.errors);
    // A layout with a text that is wrong is shown with its errors and is not saved; the saved layout stays as it was.
    const shownPrint = displayPrint(next.print);
    const printBad = shownPrint !== null && shownPrint.enabled && hasPrintErrors(printErrors(shownPrint, parameterKeys));
    if (r.settings && !printBad) onSettings(r.settings);
  };

  // The engine checks all Output steps together (sheet names, formats, csv files). Show its message when it is about this step.
  let clash: string | null = null;
  try {
    checkOutputNodes(withBindingPlaceholders(definition));
  } catch (e) {
    const message = errorText(e);
    if (message.includes(`"${step.id}"`)) clash = message;
  }
  // A fault of the print layout is shown under its field, so the engine's own sentence is not shown a second time.
  const shownNow = displayPrint(v.print);
  if (shownNow?.enabled && hasPrintErrors(printErrors(shownNow, parameterKeys))) clash = null;
  const missing = outputMissing(v);

  return (
    <div className={styles.rowCard} style={{ gap: 16, borderBottom: 0, padding: 0 }}>
      <Bind name="file" label={t('builder.output.file')}>
        <Field label={t('builder.output.file')} hint={t('builder.output.fileHint')} value={v.file} disabled={readOnly} error={errors.file} onChange={(e) => apply({ ...v, file: e.target.value })} />
      </Bind>
      <Bind name="format" label={t('builder.output.format')}>
      <div>
        <span className={styles.label}>{t('builder.output.format')}</span>
        <Dropdown label={t('builder.output.format')} options={(['xlsx', 'csv'] as const).map((f) => ({ value: f, label: t(`builder.output.formats.${f}` as MessageKey) }))} value={v.format} disabled={readOnly} width="100%" onChange={(format) => apply({ ...v, format: format as OutputFormat })} />
      </div>
      </Bind>
      {v.format === 'xlsx' ? (
        <Bind name="sheet" label={t('builder.output.sheet')}>
          <Field label={t('builder.output.sheet')} hint={t('builder.output.sheetHint')} value={v.sheet} disabled={readOnly} error={errors.sheet} onChange={(e) => apply({ ...v, sheet: e.target.value })} />
        </Bind>
      ) : null}
      {clash ? <ErrorState what={t('builder.output.clash')} next={clash} /> : null}

      <LoadColumnsBar source={source} />
      <Checkbox checked={v.allColumns} disabled={readOnly} onChange={(allColumns) => apply({ ...v, allColumns })}>
        {t('builder.output.allColumns')}
      </Checkbox>
      {v.allColumns ? null : (
        <>
          <ColumnList label={t('builder.output.columns')} hint={t('builder.output.columnsHint')} values={v.columns} columns={names} disabled={readOnly} onChange={(columns) => apply({ ...v, columns })} />
        </>
      )}

      <SortRows rows={v.sort} names={names} readOnly={readOnly} onChange={(sort) => apply({ ...v, sort })} />

      {v.format === 'xlsx' ? <PrintGroup value={v.print} columnNames={v.columns.length > 0 ? v.columns : names} sheetName={typeof step.settings.sheet === 'string' ? step.settings.sheet : ''} parameterKeys={parameterKeys} readOnly={readOnly} onChange={(print) => apply({ ...v, print })} /> : null}

      <ColumnList label={t('builder.output.numberLike')} hint={t('builder.output.numberLikeHint')} values={v.numberLikeText} columns={names} disabled={readOnly} onChange={(numberLikeText) => apply({ ...v, numberLikeText })} />
      {missing.length > 0 ? (
        <p className={styles.note} role="status">
          {t('common.numbered', { label: t('builder.output.stillMissing'), n: missing.join(' ') })}
        </p>
      ) : null}
      {v.format === 'xlsx' ? <AddSheetMenu {...props} /> : null}
    </div>
  );
}
