import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import type { Node, NodeProps } from '@xyflow/react';
import type { FlowNode } from '../../engine/flow/types';
import { translate } from '../i18n';
import type { MessageKey } from '../i18n';
import { Icon } from '../components';
import { STEP_CATALOG } from './graph';
import { STEP_ICONS } from './step-icons';
import { countRender } from './render-counter';
import styles from './builder.module.css';

export interface StepCardData extends Record<string, unknown> {
  step: FlowNode;
  number: number;
  inputs: string[];
  outputs: readonly string[];
}

export type StepCardNode = Node<StepCardData, 'step'>;

const HANDLE_NAMES: Record<string, MessageKey | ''> = { in: '', out: '', in1: '', in2: '', in3: '', match: 'builder.port.match', nomatch: 'builder.port.noMatch', left: 'builder.handle.left', right: 'builder.handle.right', kept: 'builder.port.kept', removed: 'builder.port.removed', ok: 'builder.port.ok', errors: 'builder.port.errors', added: 'builder.port.added', changed: 'builder.port.changed', new: 'builder.port.new', old: 'builder.port.old' };
const handleName = (h: string): string => (HANDLE_NAMES[h] === undefined ? h : HANDLE_NAMES[h] === '' ? '' : translate(HANDLE_NAMES[h] as MessageKey));
const at = (i: number, n: number): string => `${((i + 1) / (n + 1)) * 100}%`;

/** A step as a 240 x 56 px card: number, name and type. Inputs sit on top, outputs at the bottom. */
function StepCardView({ data, selected }: NodeProps<StepCardNode>) {
  countRender('StepCard');
  const { step, number, inputs, outputs } = data;
  return (
    <div className={`${styles.card} ${selected ? styles.cardSelected : ''}`}>
      {inputs.map((h, i) => (
        <Handle key={`in-${h}`} id={h} type="target" position={Position.Top} style={{ left: at(i, inputs.length) }} />
      ))}
      <span className={styles.number} aria-hidden="true">
        {number}
      </span>
      <span className={styles.cardText}>
        <span className={styles.cardTitle} data-user-content>{step.label ?? step.id}</span>
        {step.type === 'reference_table' ? (
          // The table that the step reads, in place of the type name (the type is already in the title of a new step).
          typeof step.settings.table === 'string' && step.settings.table !== '' ? (
            <span className={styles.cardSub} data-user-content>{step.settings.table}</span>
          ) : (
            <span className={styles.cardSub}>{translate('builder.card.chooseTable')}</span>
          )
        ) : step.type === 'output' && Array.isArray(step.settings.sheets) && step.settings.sheets.length > 1 ? (
          // An Output step that writes several sheets says how many (SPEC 17.2 item 11).
          <span className={styles.cardSub}>{translate('builder.card.sheets', { n: step.settings.sheets.length })}</span>
        ) : (
          <span className={styles.cardSub}>{STEP_CATALOG[step.type].label}</span>
        )}
      </span>
      <span className={styles.cardIcon} aria-hidden="true">
        <Icon name={STEP_ICONS[step.type]} />
      </span>
      {outputs.map((h, i) => (
        <Handle key={`out-${h}`} id={h} type="source" position={Position.Bottom} style={{ left: at(i, outputs.length) }} />
      ))}
      {outputs.length > 1
        ? outputs.map((h, i) => (
            <span key={`label-${h}`} className={styles.handleLabel} style={{ left: at(i, outputs.length), bottom: -24, transform: 'translateX(8px)' }} aria-hidden="true">
              {handleName(h)}
            </span>
          ))
        : null}
    </div>
  );
}

export const StepCard = memo(StepCardView);
