import { quoteIdent, quoteString } from '../sql';
import type { Column } from '../types';
import type { NodeModule } from './types';

/** The two columns of the output (SPEC 19.1). */
export const COLUMN_LIST_COLUMNS: Column[] = [
  { name: 'Position', type: 'number' },
  { name: 'Column name', type: 'text' },
];

/**
 * One row for each column of the input, in the order of the input: `Position` from 1 and `Column name` exactly as the input names it (SPEC 19.1).
 * The rows are built from the schema of the input, never from its rows, so an input with no rows still lists its columns, and a file that has
 * other columns on another run gives another list. The step has no settings.
 */
export const columnListNode: NodeModule = {
  type: 'column_list',
  compile: ({ inputs }) => {
    const input = inputs.in!;
    const [position, name] = COLUMN_LIST_COLUMNS.map((c) => quoteIdent(c.name));
    const values = input.columns.map((c, i) => `(${i + 1}, ${quoteString(c.name)})`).join(', ');
    // An input has at least one column; the guard keeps the statement valid if it ever has none.
    const sql = input.columns.length > 0 ? `SELECT CAST(p AS DOUBLE) AS ${position}, CAST(n AS VARCHAR) AS ${name} FROM (VALUES ${values}) AS t(p, n)` : `SELECT CAST(NULL AS DOUBLE) AS ${position}, CAST(NULL AS VARCHAR) AS ${name} WHERE FALSE`;
    return { out: { sql, columns: COLUMN_LIST_COLUMNS } };
  },
};
