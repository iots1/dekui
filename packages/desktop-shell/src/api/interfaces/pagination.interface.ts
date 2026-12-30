export interface IPagination {
    page: number;
    page_size: number;
    total: number;
    total_records: number;
    total_pages: number;
    /** True when the limit was cut short: ask for the next pages. */
    is_large_dataset?: boolean;
}
