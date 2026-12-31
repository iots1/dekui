import type { IPagination } from './pagination.interface.ts';

/** One page of a list, and where it stands in the whole. */
export interface IPagedRows<Item> {
    rows: Item[];
    pagination: IPagination;
}
