import type { IMockResource } from './mock-resource.interface.ts';
import type { IMockRow } from './mock-row.interface.ts';

export interface IMockDb {
    /** Every row, soft-deleted ones included. */
    table: (resource: IMockResource) => Promise<IMockRow[]>;
    save: (resource: IMockResource, rows: IMockRow[]) => void;
}
