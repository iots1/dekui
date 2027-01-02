/**
 * What the view of a list page that the server pages shares, written to src/shared/ with the other
 * shared files. The list itself, `createPagedList`, comes with the kit.
 */

/** By path, from src/shared/. */
export const pagedListFiles: Record<string, string> = {
    'view/interfaces/shown-page.interface.ts': `import type { IPagination } from '@dekui/desktop-shell';

/** Where the rows a grid is given stand in the whole list, as the server paged it. */
export interface IShownPage {
    meta: IPagination;
    /** The question changed, so the first row is highlighted again. */
    shouldReset: boolean;
}
`,
    'view/interfaces/paged-view-options.interface.ts': `/** What the view of a list the server pages reports. */
export interface IPagedViewOptions {
    /** The search box, or another filter, changed. */
    onFilter: () => void;
    onPage: (page: number) => void;
    onSort: () => void;
    /** A key in the search box, before the grid takes it: true when the page keeps it. */
    onSearchKey: (event: KeyboardEvent) => boolean;
}
`,
};
