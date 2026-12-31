import type { IMockTables } from './mock-tables.interface.ts';

/** The writes of one action, kept aside until it is done. */
export interface IMockUnit {
    tables: IMockTables;
    /** Stores them all. When one table cannot be stored, those stored before it are put back. */
    commit: () => void;
}
