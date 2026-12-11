import { PARAMETER_TYPES } from './parameters';
import type { FlowParameter } from './parameters';

/**
 * Flow definition: the single JSON format that the canvas writes and the engine runs.
 *
 * The shape follows React Flow (`nodes` with `position`, `edges` with named handles), so the
 * canvas needs no conversion. Settings of each node type are validated by the module of that
 * node type; this file only knows the envelope and the ports.
 */

/** The first format. A new flow and every flow without parameters stay in it. */
export const BASE_SCHEMA_VERSION = 1;
/** Version 2 may carry `parameters`. Older definitions load with an empty list, and are never rewritten. */
export const PARAMETERS_SCHEMA_VERSION = 2;
/** Version 3: a single-value setting may be a binding `{"$param": "key"}` (SPEC 13.3). */
export const BINDINGS_SCHEMA_VERSION = 3;
/** Version 4: a definition that holds one of the seven steps of Phase 8 (`NEW_STEP_TYPES`) (SPEC 15.4). */
export const STEPS_SCHEMA_VERSION = 4;
/** The latest format: an Output step with a print layout makes a definition version 5 (SPEC 16.1). */
export const PRINT_SCHEMA_VERSION = 5;
/** Version 6: an Output step holds `sheets`, one card for each connection (SPEC 17.2). */
export const SHEETS_SCHEMA_VERSION = 6;
/** Version 7: a List columns step, or an Input step with `exclude` (SPEC 19.1 and 19.2). */
export const COLUMN_LIST_SCHEMA_VERSION = 7;
/** Version 8: an Output sheet with a `print.canvas`, the layout as objects (SPEC 22.2 item 4). */
export const CANVAS_SCHEMA_VERSION = 8;
/** The version of a new definition and of the examples of the AI brief. Version 8 is only for a definition that holds a canvas (D190), so this stays 7. */
export const FLOW_SCHEMA_VERSION = 7;
export const SUPPORTED_SCHEMA_VERSIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/** A setting that takes its value from a parameter of the flow. */
export interface ParamBinding {
  $param: string;
}

export const NODE_TYPES = [
  'input_file',
  'reference_table',
  'column_mapping',
  'filter',
  'formula_column',
  'lookup_join',
  'group_by',
  'unpivot',
  'pivot',
  'append',
  'output',
  'sql',
  'sort',
  'dedupe',
  'top_n',
  'split_column',
  'clean_text',
  'check',
  'compare',
  'column_list',
] as const;

/** The steps of Phase 8. A definition that holds one is schemaVersion 4; older definitions never do. */
export const NEW_STEP_TYPES = ['sort', 'dedupe', 'top_n', 'split_column', 'clean_text', 'check', 'compare'] as const;

export type NodeType = (typeof NODE_TYPES)[number];

export interface FlowNode {
  id: string;
  type: NodeType;
  /** Name shown on the canvas. */
  label?: string;
  /** Canvas position. The engine ignores it. */
  position?: { x: number; y: number };
  /** Settings of the node type. Validated by the node module. */
  settings: Record<string, unknown>;
}

export interface FlowEdge {
  id?: string;
  source: string;
  /** Output handle of the source node. Defaults to the first output of its type. */
  sourceHandle?: string;
  target: string;
  /** Input handle of the target node. Defaults to the first input of its type. */
  targetHandle?: string;
}

export interface FlowDefinition {
  schemaVersion: (typeof SUPPORTED_SCHEMA_VERSIONS)[number];
  name?: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  /** From schemaVersion 2. Missing in a version 1 definition, which means no parameters. Version 3 settings may hold bindings. */
  parameters?: FlowParameter[];
}

export interface FlowEdgeResolved {
  source: string;
  sourceHandle: string;
  target: string;
  targetHandle: string;
}

/** An input handle of a fixed set of handles. */
export interface FixedInput {
  name: string;
  required: boolean;
}

export type NodeInputs =
  /** A named set of handles, for example `left` and `right` of a lookup. */
  | { kind: 'fixed'; handles: readonly FixedInput[] }
  /** Handles `in1`, `in2`, ... with no gap. The number gives the order. */
  | { kind: 'variadic'; min: number };

export interface NodePorts {
  inputs: NodeInputs;
  outputs: readonly string[];
}

export const NODE_PORTS: Readonly<Record<NodeType, NodePorts>> = {
  input_file: { inputs: { kind: 'fixed', handles: [] }, outputs: ['out'] },
  reference_table: { inputs: { kind: 'fixed', handles: [] }, outputs: ['out'] },
  column_mapping: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['out'] },
  filter: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['match', 'nomatch'] },
  formula_column: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['out'] },
  lookup_join: {
    inputs: {
      kind: 'fixed',
      handles: [
        { name: 'left', required: true },
        // Needed only when the lookup reads another node. A reference table is named in the settings.
        { name: 'right', required: false },
      ],
    },
    outputs: ['out'],
  },
  group_by: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['out'] },
  unpivot: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['out'] },
  pivot: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['out'] },
  append: { inputs: { kind: 'variadic', min: 2 }, outputs: ['out'] },
  // Phase 10: one connection for each sheet (1 to 20), like Append. The old handle `in` is read as `in1` (see `normalInputHandle`).
  output: { inputs: { kind: 'variadic', min: 1 }, outputs: [] },
  sql: { inputs: { kind: 'variadic', min: 1 }, outputs: ['out'] },
  sort: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['out'] },
  dedupe: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['kept', 'removed'] },
  top_n: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['out'] },
  // Phase 12: one row for each column of the input (SPEC 19.1).
  column_list: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['out'] },
  split_column: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['out'] },
  clean_text: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['out'] },
  check: { inputs: { kind: 'fixed', handles: [{ name: 'in', required: true }] }, outputs: ['ok', 'errors'] },
  compare: {
    inputs: {
      kind: 'fixed',
      handles: [
        { name: 'new', required: true },
        { name: 'old', required: true },
      ],
    },
    outputs: ['added', 'removed', 'changed'],
  },
};

export const VARIADIC_HANDLE = /^in([1-9]\d*)$/;

/** The input handle that a connection uses: the old handle `in` of an Output step is `in1` (SPEC 17.2 item 4). */
export function normalInputHandle(type: NodeType, handle: string): string {
  return type === 'output' && handle === 'in' ? 'in1' : handle;
}

/** JSON schema of the envelope (draft-07). Settings are checked per node type, not here. */
export const flowJsonSchema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'Data flow definition',
  type: 'object',
  definitions: {
    paramBinding: {
      description: 'From schemaVersion 3: replaces the value of a single-value setting. The key names a parameter of the flow.',
      type: 'object',
      required: ['$param'],
      properties: { $param: { type: 'string', minLength: 1 } },
      additionalProperties: false,
    },
  },
  required: ['schemaVersion', 'nodes', 'edges'],
  properties: {
    schemaVersion: { enum: [...SUPPORTED_SCHEMA_VERSIONS] },
    name: { type: 'string' },
    parameters: {
      type: 'array',
      description: 'From schemaVersion 2. Each key is unique without regard to case.',
      items: {
        type: 'object',
        required: ['key', 'label', 'type', 'required'],
        properties: {
          key: { type: 'string', pattern: '^[A-Za-z_][A-Za-z0-9_]*$', maxLength: 40 },
          label: { type: 'string', minLength: 1 },
          type: { enum: [...PARAMETER_TYPES] },
          required: { type: 'boolean' },
          default: { type: ['string', 'number', 'boolean'] },
          options: { type: 'array', items: { type: 'string', minLength: 1 }, uniqueItems: true },
          help: { type: 'string' },
        },
      },
    },
    nodes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'type', 'settings'],
        properties: {
          id: { type: 'string', minLength: 1 },
          type: { enum: [...NODE_TYPES] },
          label: { type: 'string' },
          position: {
            type: 'object',
            required: ['x', 'y'],
            properties: { x: { type: 'number' }, y: { type: 'number' } },
          },
          settings: { type: 'object', description: 'A single-value setting may be a paramBinding (schemaVersion 3).' },
        },
      },
    },
    edges: {
      type: 'array',
      items: {
        type: 'object',
        required: ['source', 'target'],
        properties: {
          id: { type: 'string' },
          source: { type: 'string', minLength: 1 },
          sourceHandle: { type: 'string' },
          target: { type: 'string', minLength: 1 },
          targetHandle: { type: 'string' },
        },
      },
    },
  },
} as const;
