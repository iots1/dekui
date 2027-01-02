import type { IPagedRows } from '../../api/interfaces/paged-rows.interface.ts';
import type { HeldKey } from '../types/held-key.type.ts';
import type { IListQuery } from './list-query.interface.ts';
import type { IPagedGrid } from './paged-grid.interface.ts';

export interface IPagedListOptions<Answer extends IPagedRows<unknown>, Key extends HeldKey> {
    grid: IPagedGrid<Key>;
    /** What is in the search box now. */
    keyword: () => string;
    /**
     * `signal` gives the read up, when a newer question is asked or the page is gone: hand it to
     * every request that the read makes.
     */
    read: (query: IListQuery, signal: AbortSignal) => Promise<Answer>;
    /** Given the answer to the latest question only. */
    show: (answer: Answer, shouldReset: boolean) => void;
    onError: (error: unknown) => void;
    /** Enter in the search box found no row to open. */
    onNothing?: () => void;
}
