/** What a list page asks a server: one page of what the search box finds, in an order. */
export interface IListQuery {
    page: number;
    limit: number;
    /** As the API writes it, `field:asc`; undefined is the list's own order. */
    sort: string | undefined;
    search: string;
}
