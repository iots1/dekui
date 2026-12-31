/** What the view of a list the server pages reports. */
export interface IPagedViewOptions {
    /** The search box, or another filter, changed. */
    onFilter: () => void;
    onPage: (page: number) => void;
    onSort: () => void;
    /** A key in the search box, before the grid takes it: true when the page keeps it. */
    onSearchKey: (event: KeyboardEvent) => boolean;
}
