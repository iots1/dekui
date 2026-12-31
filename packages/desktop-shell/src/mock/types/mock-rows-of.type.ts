import type { IMockRow } from '../interfaces/mock-row.interface.ts';

/** The rows of a table that are not deleted, by its type; none for a type that is not there. */
export type MockRowsOf = (type: string) => Promise<IMockRow[]>;
