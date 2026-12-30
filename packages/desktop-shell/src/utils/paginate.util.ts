import { t } from '../i18n/shell.text.ts';

/** Client-side paging that reports the same shape a paging server would. */
export interface PageInfo {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
}

export function paginate<Row>(
    rows: Row[],
    page = 1,
    pageSize = 20,
): { rows: Row[]; pagination: PageInfo } {
    const total_pages = Math.max(1, Math.ceil(rows.length / pageSize));
    const current = Math.min(total_pages, Math.max(1, page));
    return {
        rows: rows.slice((current - 1) * pageSize, current * pageSize),
        pagination: { page: current, page_size: pageSize, total: rows.length, total_pages },
    };
}

/** "21–36 of 36" */
export function rangeText({
    page = 1,
    page_size: pageSize,
    total = 0,
}: Partial<PageInfo> & Pick<PageInfo, 'page_size'>): string {
    if (total === 0) return t('0 records');
    const first = (page - 1) * pageSize + 1;
    return t('{first}–{last} of {total}', { first, last: Math.min(total, page * pageSize), total });
}
