import type { ComponentType } from 'react';
import type { FlowDefinition, FlowNode, NodeType } from '../../../engine/flow/types';
import type { ParameterValue } from '../../../engine/flow/parameters';
import type { RefTable } from '../../../engine/versions';

/** What a form may need from the builder besides the step: the test files and reference tables, to load columns. */
export interface FormContext {
  testFiles: Record<string, File>;
  refTables: RefTable[];
  /** Test values of the parameters, by key. */
  parameterValues?: Record<string, ParameterValue | undefined>;
  /** The test date of the builder (the date of the Test tab), an ISO date. */
  testDate: string;
  /** For the date check: the range of the open flow version, and whether tables with no version are left out. */
  coverage?: { range: { validFrom: string; validTo: string | null }; skipEmpty: boolean };
}

export interface FormProps {
  context: FormContext;
  step: FlowNode;
  definition: FlowDefinition;
  /** Called with the complete new settings of the step, only when they are valid for the form. */
  onSettings: (settings: Record<string, unknown>) => void;
  /** Called with a new definition, for a form that changes the connections of its step with its settings (the sheets of an Output step). */
  onDefinition?: (definition: FlowDefinition) => void;
  readOnly: boolean;
}

export type FormComponent = ComponentType<FormProps>;
/** One form for every step type: the compiler refuses a missing one. */
export type FormRegistry = Record<NodeType, FormComponent>;
