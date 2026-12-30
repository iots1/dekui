import type { IPagination } from '../../api/interfaces/pagination.interface.ts';
import type { IMockRow } from './mock-row.interface.ts';

export interface IListed {
    rows: IMockRow[];
    pagination: IPagination;
    /** The columns asked for, or null for all of them. */
    fields: string[] | null;
    isPaged: boolean;
}
