import type { ISearchResult } from './search-result.interface.ts';

export interface IDashboardList {
    id: string;
    title: string;
    /** Shown when there are no items. */
    empty: string;
    items: ISearchResult[];
}
