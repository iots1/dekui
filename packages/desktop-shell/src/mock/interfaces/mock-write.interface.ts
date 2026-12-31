import type { IMockRow } from './mock-row.interface.ts';

/** What a rule is told of a request. A read or a delete writes no values. */
export interface IMockWrite {
    /** The columns of the table that the body writes, two-language ones flat. */
    values: Readonly<Record<string, unknown>>;
    /** The row as it is stored: undefined for a new one and for a list. */
    row: IMockRow | undefined;
    /** The columns of `values` that differ from the stored row; all of them for a new one. */
    changed: readonly string[];
}
