import type { HeldKey } from '../types/held-key.type.ts';

/** What a paged list uses of the data grid. */
export interface IPagedGrid<Key extends HeldKey> {
    readonly pageSize: number;
    readonly sortParam: string | undefined;
    showLoading: () => void;
    handleKey: (event: Key) => boolean;
}
