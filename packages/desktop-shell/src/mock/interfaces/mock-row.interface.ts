/** A row of a table of the pretend backend. */
export interface IMockRow {
    id: string;
    [column: string]: unknown;
}
