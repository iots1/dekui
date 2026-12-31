import type { IPagedRows } from '@dekui/desktop-shell';

import type { IListQuery } from '../../domain/interfaces/list-query.interface.ts';
import type { HeldKey } from '../types/held-key.type.ts';
import type { IPagedGrid } from './paged-grid.interface.ts';

export interface IPagedListOptions<Answer extends IPagedRows<unknown>, Key extends HeldKey> {
    grid: IPagedGrid<Key>;
    /** What is in the search box now. */
    keyword: () => string;
    read: (query: IListQuery) => Promise<Answer>;
    /** Given the answer to the latest question only. */
    show: (answer: Answer, shouldReset: boolean) => void;
    onError: (error: unknown) => void;
    /** Enter in the search box found no row to open. */
    onNothing?: () => void;
}
