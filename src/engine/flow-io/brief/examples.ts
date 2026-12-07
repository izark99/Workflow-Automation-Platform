import type { FlowDefinition } from '../../flow/types';
import { FLOW_SCHEMA_VERSION } from '../../flow/types';

/**
 * The three example flows of the AI brief (SPEC 20.6 point 3), each with the request that gives it. They teach the format by example: a small
 * flow, a flow with a Lookup to a reference table and a formula column, and a flow with Group by, Pivot and an Output that writes two sheets.
 * Each one goes through `readFlowText` with no error and no warning, and each one runs through the real engine in Chromium on generated
 * files (`acceptance/brief-examples.spec.ts`). The column names and the values here belong to the examples only: no flow of the app uses them.
 */
export interface ExampleFlow {
  id: 'small' | 'lookup' | 'sheets';
  /** What a person might ask, as the brief shows it. */
  request: string;
  /** The reference tables that the example reads, with their columns, so a reader of the example knows they exist. */
  referenceTables: readonly { name: string; columns: readonly string[] }[];
  flow: FlowDefinition;
}

export const EXAMPLE_FLOWS: readonly ExampleFlow[] = [
  {
    id: 'small',
    request: 'In the timesheet, keep the rows where Hours is more than 8 and give me an Excel file with only those rows.',
    referenceTables: [],
    flow: {
      schemaVersion: FLOW_SCHEMA_VERSION,
      nodes: [
        { id: 'timesheet', type: 'input_file', label: 'Timesheet', settings: { key: 'Timesheet', headerRow: 1 } },
        { id: 'long_days', type: 'filter', label: 'Hours over 8', settings: { condition: '[Hours] > 8' } },
        { id: 'result', type: 'output', label: 'Long days', settings: { file: 'Result', format: 'xlsx', sheet: 'Long days' } },
      ],
      edges: [
        { source: 'timesheet', target: 'long_days', targetHandle: 'in' },
        { source: 'long_days', sourceHandle: 'match', target: 'result', targetHandle: 'in1' },
      ],
    },
  },
  {
    id: 'lookup',
    request: 'For each order, bring the price from the reference table Prices (matched by Product) and add a column Amount that is Qty times Price. An order with no price gets an Amount of 0.',
    referenceTables: [{ name: 'Prices', columns: ['Product', 'Price'] }],
    flow: {
      schemaVersion: FLOW_SCHEMA_VERSION,
      nodes: [
        { id: 'orders', type: 'input_file', label: 'Orders', settings: { key: 'Orders', headerRow: 1 } },
        {
          id: 'prices',
          type: 'lookup_join',
          label: 'Find the price',
          settings: { source: { kind: 'reference', table: 'Prices' }, keys: [{ left: 'Product', right: 'Product' }], bring: [{ column: 'Price' }], onNoMatch: 'blank' },
        },
        { id: 'amount', type: 'formula_column', label: 'Amount', settings: { name: 'Amount', expression: '[Qty] * [Price]' } },
        { id: 'result', type: 'output', label: 'Orders with amount', settings: { file: 'Result', format: 'xlsx', sheet: 'Orders' } },
      ],
      edges: [
        { source: 'orders', target: 'prices', targetHandle: 'left' },
        { source: 'prices', target: 'amount', targetHandle: 'in' },
        { source: 'amount', target: 'result', targetHandle: 'in1' },
      ],
    },
  },
  {
    id: 'sheets',
    request: 'From the sales file, give me the total Amount for each Region and Month, and also a table with one row for each Region and one column for each Month. Put both in one Excel file, on two sheets.',
    referenceTables: [],
    flow: {
      schemaVersion: FLOW_SCHEMA_VERSION,
      nodes: [
        { id: 'sales', type: 'input_file', label: 'Sales', settings: { key: 'Sales', headerRow: 1 } },
        {
          id: 'totals',
          type: 'group_by',
          label: 'Total by region and month',
          settings: { groupBy: ['Region', 'Month'], aggregations: [{ fn: 'sum', column: 'Amount', as: 'Total' }] },
        },
        {
          id: 'matrix',
          type: 'pivot',
          label: 'One column for each month',
          settings: { rowKeys: ['Region'], columnSource: 'Month', value: 'Total', aggregation: 'sum', columns: { from: 'data' }, fill: 0 },
        },
        {
          id: 'result',
          type: 'output',
          label: 'Sales report',
          settings: {
            file: 'Result',
            format: 'xlsx',
            sheets: [
              { name: 'Totals', source: 'totals:out', sort: [{ column: 'Region' }, { column: 'Month' }] },
              { name: 'By month', source: 'matrix:out', sort: [{ column: 'Region' }] },
            ],
          },
        },
      ],
      edges: [
        { source: 'sales', target: 'totals', targetHandle: 'in' },
        { source: 'totals', target: 'matrix', targetHandle: 'in' },
        { source: 'totals', target: 'result', targetHandle: 'in1' },
        { source: 'matrix', target: 'result', targetHandle: 'in2' },
      ],
    },
  },
];
