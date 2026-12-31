import type { IPagination } from '@dekui/desktop-shell';

/** Where the rows a grid is given stand in the whole list, as the server paged it. */
export interface IShownPage {
    meta: IPagination;
    /** The question changed, so the first row is highlighted again. */
    shouldReset: boolean;
}
