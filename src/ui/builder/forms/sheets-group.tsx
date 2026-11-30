import { useEffect, useMemo, useState } from 'react';
import { withBindingPlaceholders } from '../../../engine/flow/bindable';
import { checkOutputNodes } from '../../../engine/nodes/output';
import { validateFlow } from '../../../engine/flow/validate';
import { Button, Checkbox, Dropdown, ErrorState, Field, Icon } from '../../components';
import { errorText, useT } from '../../i18n';
import { Bind } from '../parameter-control/bind';
import { sourceOptions } from '../graph';
import { ColumnList, LoadColumnsBar, SectionLabel } from './column-pickers';
import { addSheet, changeSource, moveSheet, removeSheet, setSheet, sheetCards } from './output-sheets-logic';
import type { SheetCard, SheetNote, SheetsResult } from './output-sheets-logic';
import { validateSheetName } from './output-logic';
import { PrintGroup } from './print-group';
import { displayPrint, hasPrintErrors, printErrors, printFromSettings } from './print-logic';
import type { PrintValue } from './print-logic';
import { SortRows } from './sort-rows';
import { sortRowsFromList, sortRowsToList } from './sort-logic';
import type { SortRow } from './sort-logic';
import { onSheetNotes } from './sheets-notes';
import type { FormProps } from './types';
import { useSourceColumns } from './use-source-columns';
import styles from './column-pickers.module.css';
import own from './sheets-group.module.css';

interface CardProps {
  form: FormProps;
  card: SheetCard;
  count: number;
  /** Applies a result of an operation: a new definition, or the message that says why it was refused. */
  run: (r: SheetsResult) => void;
}

/** One sheet of the step: its source, its name, the columns, the sort, the print layout and the number-like text. */
function SheetCardView({ form, card, count, run }: CardProps) {
  const t = useT();
  const { step, definition, readOnly, onDefinition } = form;
  const n = card.index + 1;
  const sourceColumns = useSourceColumns(form, `in${n}`);
  const parameterKeys = (definition.parameters ?? []).map((p) => p.key);
  const names = sourceColumns.columns ? sourceColumns.columns.map((c) => c.name) : null;
  const options = useMemo(() => sourceOptions(definition, step.id), [definition, step.id]);

  const [name, setName] = useState(card.name);
  const nameError = validateSheetName(name.trim());
  const [allColumns, setAllColumns] = useState(card.columns === undefined);
  const [columns, setColumns] = useState<string[]>(card.columns ?? []);
  const [sort, setSort] = useState<SortRow[]>(() => sortRowsFromList(card.sort));
  const [numberLike, setNumberLike] = useState<string[]>(card.numberLikeText);
  const [print, setPrint] = useState<PrintValue>(() => printFromSettings(card.print));

  const save = (values: Parameters<typeof setSheet>[3]): void => onDefinition?.(setSheet(definition, step.id, card.index, values));
  const path = `sheets.${card.index}`;
  const missing = (!allColumns && columns.length === 0) || sort.some((k) => (k.kind === 'column' ? k.column.trim() === '' : k.expression.trim() === ''));

  return (
    <section role="group" aria-label={t('builder.sheets.sheetTitle', { n })} className={own.card} data-sheet={n}>
      <header className={own.head}>
        <strong>{t('builder.sheets.sheetTitle', { n })}</strong>
        <span className={own.title} data-user-content>{card.name}</span>
        {count > 1 ? (
          <span className={own.tools}>
            <Button size="sm" icon disabled={readOnly || card.index === 0} aria-label={t('builder.sheets.moveUp')} onClick={() => run(moveSheet(definition, step.id, card.index, 'up'))}>
              <Icon name="arrow-up" />
            </Button>
            <Button size="sm" icon disabled={readOnly || card.index === count - 1} aria-label={t('builder.sheets.moveDown')} onClick={() => run(moveSheet(definition, step.id, card.index, 'down'))}>
              <Icon name="arrow-down" />
            </Button>
            <Button size="sm" icon disabled={readOnly} aria-label={t('builder.sheets.removeSheet')} onClick={() => run(removeSheet(definition, step.id, card.index))}>
              <Icon name="x" />
            </Button>
          </span>
        ) : null}
      </header>
      <div>
        <span className={styles.label}>{t('builder.sheets.source')}</span>
        <Dropdown label={t('builder.sheets.source')} options={options} value={card.source} disabled={readOnly} width="100%" userContent onChange={(value) => run(changeSource(definition, step.id, card.index, value))} />
      </div>
      <Bind name={`${path}.name`} label={t('builder.output.sheet')}>
        <Field
          label={t('builder.output.sheet')}
          hint={t('builder.output.sheetHint')}
          value={name}
          disabled={readOnly}
          error={nameError}
          onChange={(e) => {
            setName(e.target.value);
            if (!validateSheetName(e.target.value.trim())) save({ name: e.target.value.trim() });
          }}
        />
      </Bind>

      <LoadColumnsBar source={sourceColumns} />
      <Checkbox
        checked={allColumns}
        disabled={readOnly}
        onChange={(all) => {
          setAllColumns(all);
          save({ columns: all || columns.length === 0 ? undefined : columns });
        }}
      >
        {t('builder.output.allColumns')}
      </Checkbox>
      {allColumns ? null : (
        <ColumnList
          label={t('builder.output.columns')}
          hint={t('builder.output.columnsHint')}
          values={columns}
          columns={names}
          disabled={readOnly}
          onChange={(next) => {
            setColumns(next);
            save({ columns: next.length > 0 ? next : undefined });
          }}
        />
      )}
      <SortRows
        rows={sort}
        names={names}
        readOnly={readOnly}
        onChange={(rows) => {
          setSort(rows);
          save({ sort: sortRowsToList(rows) });
        }}
      />
      <PrintGroup
        path={`${path}.print`}
        value={print}
        parameterKeys={parameterKeys}
        readOnly={readOnly}
        onChange={(next) => {
          setPrint(next);
          const shown = displayPrint(next);
          const bad = shown !== null && shown.enabled && hasPrintErrors(printErrors(shown, parameterKeys));
          // A layout with a text that is wrong is shown with its errors and is not saved; the saved layout stays as it was.
          if (!bad) save({ print: next ?? undefined });
        }}
      />
      <ColumnList
        label={t('builder.output.numberLike')}
        hint={t('builder.output.numberLikeHint')}
        values={numberLike}
        columns={names}
        disabled={readOnly}
        onChange={(next) => {
          setNumberLike(next);
          save({ numberLikeText: next });
        }}
      />
      {missing ? (
        <p className={styles.note} role="status">
          {t('builder.output.stillMissing')}
        </p>
      ) : null}
    </section>
  );
}

/** What the group says about a result of an operation or a change of the canvas, in one polite line. */
function noteText(t: ReturnType<typeof useT>, note: SheetNote): string {
  return t(note.kind === 'removed' ? 'builder.sheets.removed' : 'builder.sheets.added', { n: note.n, name: note.name });
}

/**
 * The group "Sheets" of an Output step that writes several sheets (SPEC 17.2, DESIGN "Sheets of an Output step"): one card for each sheet in the
 * order of the file, "Add sheet", and the problems of the step. The cards and the connections of the canvas are kept in step by `output-sheets-logic`.
 */
export function SheetsGroup(form: FormProps) {
  const t = useT();
  const { step, definition, readOnly, onDefinition } = form;
  const cards = sheetCards(definition, step.id);
  const [message, setMessage] = useState<string | null>(null);
  // The cards keep what the person typed until a sheet is added, removed, moved or re-sourced; then they are read again from the settings.
  const [revision, setRevision] = useState(0);
  useEffect(
    () =>
      onSheetNotes(step.id, (notes) => {
        setMessage(notes.map((n) => noteText(t, n)).join(' '));
        setRevision((r) => r + 1);
      }),
    [step.id, t],
  );

  const run = (r: SheetsResult): void => {
    if (r.ok) {
      setMessage(null);
      setRevision((x) => x + 1);
      onDefinition?.(r.definition);
    } else setMessage(r.reason);
  };

  // The problems of the step: the engine's own sentences about its sheets (names, connections, sources), shown at once.
  const problems: string[] = [];
  try {
    checkOutputNodes(withBindingPlaceholders(definition));
  } catch (e) {
    const text = errorText(e);
    if (text.includes(`"${step.id}"`)) problems.push(text);
  }
  const checked = validateFlow(definition);
  if (!checked.ok) for (const e of checked.errors) if (e.nodeId === step.id && (e.code === 'invalid_sheets' || e.messageId?.startsWith('engine.sheet'))) problems.push(errorText(e));

  const addOptions = sourceOptions(definition, step.id).filter((o) => o.value !== '');
  return (
    <div role="group" aria-label={t('builder.sheets.group')} className={own.group}>
      <SectionLabel label={t('builder.sheets.group')} flush />
      {cards.map((c) => (
        <SheetCardView key={`${revision}|${c.index}|${c.source}`} form={form} card={c} count={cards.length} run={run} />
      ))}
      {problems.map((p) => (
        <ErrorState key={p} what={t('builder.sheets.problem')} next={p} />
      ))}
      <Dropdown label={t('builder.sheets.addSheet')} buttonLabel={t('builder.sheets.addSheet')} options={addOptions} value="" disabled={readOnly || cards.length >= 20 || addOptions.length === 0} width="100%" userContent onChange={(value) => run(addSheet(definition, step.id, value))} />
      {message ? (
        <p className={styles.note} role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}

/** The group "Sheets" of a step that still has the settings of one sheet at the top: the one sheet is the form above it, and "Add sheet" turns the step into one with cards. */
export function AddSheetMenu(form: FormProps) {
  const t = useT();
  const { step, definition, readOnly, onDefinition } = form;
  const [message, setMessage] = useState<string | null>(null);
  const options = sourceOptions(definition, step.id).filter((o) => o.value !== '');
  return (
    <div role="group" aria-label={t('builder.sheets.group')} className={own.group}>
      <SectionLabel label={t('builder.sheets.group')} flush />
      <Dropdown
        label={t('builder.sheets.addSheet')}
        buttonLabel={t('builder.sheets.addSheet')}
        options={options}
        value=""
        disabled={readOnly || options.length === 0}
        width="100%"
        userContent
        onChange={(value) => {
          const r = addSheet(definition, step.id, value);
          if (r.ok) {
            setMessage(null);
            onDefinition?.(r.definition);
          } else setMessage(r.reason);
        }}
      />
      {message ? (
        <p className={styles.note} role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
