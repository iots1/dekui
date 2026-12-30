/** Client-side paging that reports the same shape a paging server would. */
export interface IPageInfo {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
}
