import { h, uid, type Child } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import { paginate, type PageInfo } from '../utils/paginate.util.ts';
import {
    nextSort,
    sortParam,
    sortRows,
    type Direction,
    type Sort,
    type SortValue,
} from '../utils/sort.util.ts';
import { openMenu } from './menu.component.ts';
import { createPagination } from './pagination.component.ts';

export interface Column<Row> {
    title: string;
    className?: string;
    render: (row: Row) => Child;
    /** `fields` are the API's columns; a leading '-' runs that one backwards. */
    sort?: { value: (row: Row) => SortValue; fields?: string[] };
}

interface DataGridOptions<Row> {
    columns: Column<Row>[];
    onOpen: (row: Row) => void;
    onSelect?: (row: Row | null, rowId: string) => void;
    /** Needed when the server pages the list, and `onSort` when it sorts it. */
    onPage?: (page: number) => void;
    onSort?: () => void;
    /** The keyboard goes back to the page, after a choice in the footer. */
    onDone?: () => void;
    emptyText: string;
}

export interface DataGrid<Row> {
    el: HTMLElement;
    id: string;
    open: () => void;
    turn: (delta: number) => void;
    openSortMenu: () => void;
    /** For the API when it pages the list; undefined means its default order. */
    readonly sortParam: string | undefined;
    readonly pageSize: number;
    /** Rows on the page being shown. */
    readonly size: number;
    readonly current: Row | null;
    /** `reset`: the question changed, so start again from the first page and row. */
    setRows: (rows: Row[], options?: { meta?: Partial<PageInfo>; reset?: boolean }) => void;
    /** Before the first rows only: a later reload keeps what is shown, selection included. */
    showLoading: () => void;
    /**
     * Says in the table that the first load failed, with a way to try again. False when rows are
     * already shown: the caller reports the error some other way, so they stay readable.
     */
    showLoadError: (message: string, retry: () => void) => boolean;
    /** True when the table took the key. */
    handleKey: (event: KeyboardEvent) => boolean;
}

/** A first load shorter than this shows nothing new, so the table does not flash. */
const SLOW_LOAD_MS = 200;
const PLACEHOLDER_ROWS = 6;

/**
 * The one data table: driven from a search box, always paged.
 *
 * Paging is either local (hand setRows() every row) or by the server (hand setRows() one page
 * with `meta`, a PageInfo, and load the page `onPage` asks for).
 * Sorting follows the same split: local rows are sorted here; a server-paged list is reloaded
 * with `sortParam` when `onSort` says it changed.
 */
export function createDataGrid<Row extends { id?: unknown }>({
    columns,
    onOpen,
    onSelect,
    onPage,
    onSort,
    onDone,
    emptyText,
}: DataGridOptions<Row>): DataGrid<Row> {
    const id = uid('grid');
    let all: Row[] = [];
    let rows: Row[] = [];
    let selected = 0;
    let page = 1;
    let isServerPaged = false;
    let sort: Sort | null = null;
    let hasRows = false;
    let isLoading = false;
    let retry: (() => void) | null = null;
    let loadingTimer: ReturnType<typeof setTimeout> | undefined;

    const tbody = h('tbody');
    // Apart from `tbody`, so that nothing here can be selected or opened.
    const placeholder = h('tbody', { class: 'grid__placeholder', 'aria-hidden': 'true' });
    const headings = columns.map((c, i) =>
        c.sort === undefined
            ? h('th', { scope: 'col' }, c.title)
            : h(
                  'th',
                  { scope: 'col', 'aria-sort': 'none' },
                  h(
                      'button',
                      {
                          type: 'button',
                          tabindex: -1,
                          onmousedown: (e) => e.preventDefault(),
                          onclick: () => sortBy(i),
                      },
                      c.title,
                  ),
              ),
    );
    const table = h(
        'table',
        { class: 'grid', id },
        h('thead', {}, h('tr', {}, headings)),
        tbody,
        placeholder,
    );
    const empty = h('p', { class: 'empty', hidden: true }, emptyText);
    const loadingStatus = h('p', { class: 'sr-only', role: 'status' });
    const failureText = h('p');
    const failure = h(
        'div',
        { class: 'empty', role: 'alert', hidden: true },
        failureText,
        h(
            'button',
            { type: 'button', class: 'btn', onclick: () => retry?.() },
            t('Try again'),
            h('kbd', {}, 'Enter'),
        ),
    );
    const pager = createPagination({
        onPage: (next) => {
            selected = 0;
            if (isServerPaged) {
                onPage?.(next);
                return;
            }
            page = next;
            showLocalPage();
        },
        onSize: () => {
            selected = 0;
            if (isServerPaged) {
                onPage?.(1);
                return;
            }
            page = 1;
            showLocalPage();
        },
        onDone,
    });

    function select(index: number): void {
        selected = Math.max(0, Math.min(rows.length - 1, index));
        [...tbody.children].forEach((tr, i) =>
            tr.setAttribute('aria-selected', String(i === selected)),
        );
        tbody.children[selected]?.scrollIntoView({ block: 'nearest' });
        onSelect?.(rows[selected] ?? null, tbody.children[selected]?.id ?? '');
    }

    const open = (): void => {
        const row = rows[selected];
        if (row !== undefined) onOpen(row);
    };

    function draw(next: Row[], keptId: unknown): void {
        rows = next;
        tbody.replaceChildren(
            ...rows.map((row, i) =>
                h(
                    'tr',
                    {
                        id: `${id}-${i}`,
                        onmousedown: (e) => {
                            e.preventDefault();
                            select(i);
                        },
                        ondblclick: open,
                    },
                    columns.map((c) => h('td', { class: c.className ?? '' }, c.render(row))),
                ),
            ),
        );
        empty.hidden = rows.length > 0;
        const kept = rows.findIndex((r) => r.id === keptId);
        select(kept === -1 ? selected : kept);
    }

    /** Takes away the placeholder rows and the failure, whichever is there. */
    function settle(): void {
        clearTimeout(loadingTimer);
        isLoading = false;
        retry = null;
        failure.hidden = true;
        placeholder.replaceChildren();
        loadingStatus.textContent = '';
        table.removeAttribute('aria-busy');
    }

    const placeholderRow = (): HTMLElement =>
        h(
            'tr',
            {},
            columns.map(() => h('td', {}, h('span', { class: 'skeleton' }))),
        );

    function showLocalPage(keptId?: unknown): void {
        // A sort or page size chosen while loading must not say the list is empty.
        if (!hasRows) return;
        const by = sort === null ? undefined : columns[sort.column]?.sort;
        const ordered =
            sort === null || by === undefined ? all : sortRows(all, by.value, sort.direction);
        const result = paginate(ordered, page, pager.pageSize);
        page = result.pagination.page;
        pager.set(result.pagination);
        draw(result.rows, keptId);
    }

    /** What to show for a column, by the way it is sorted. */
    const byDirection = (index: number, shown: Record<Direction | 'none', string>): string =>
        shown[sort?.column === index ? sort.direction : 'none'];

    function sortBy(index: number): void {
        sort = nextSort(sort, index);
        headings.forEach((th, i) => {
            if (columns[i]?.sort === undefined) return;
            const names = { asc: 'ascending', desc: 'descending', none: 'none' };
            th.setAttribute('aria-sort', byDirection(i, names));
        });
        selected = 0;
        if (isServerPaged) {
            onSort?.();
            return;
        }
        page = 1;
        showLocalPage();
    }

    /** The headers for the keyboard. */
    function openSortMenu(): void {
        const marks = { asc: ' ▲', desc: ' ▼', none: '' };
        void openMenu({
            title: t('Sort by (pick again to reverse or clear)'),
            items: columns.flatMap((c, i) =>
                c.sort === undefined
                    ? []
                    : [{ title: `${c.title}${byDirection(i, marks)}`, run: (): void => sortBy(i) }],
            ),
        });
    }

    const el = h(
        'div',
        { class: 'data-grid panel' },
        h('div', { class: 'table-wrap' }, table, empty, failure, loadingStatus),
        pager.el,
    );

    return {
        el,
        id,
        open,
        turn: pager.turn,
        openSortMenu,
        get sortParam(): string | undefined {
            const fields = sort === null ? undefined : columns[sort.column]?.sort?.fields;
            return sort === null || fields === undefined
                ? undefined
                : sortParam(fields, sort.direction);
        },
        get pageSize(): number {
            return pager.pageSize;
        },
        get size(): number {
            return rows.length;
        },
        get current(): Row | null {
            return rows[selected] ?? null;
        },
        setRows(next, { meta, reset = false } = {}): void {
            settle();
            hasRows = true;
            delete el.dataset['pending'];
            const keptId = reset ? undefined : rows[selected]?.id;
            if (reset) {
                page = 1;
                selected = 0;
            }
            isServerPaged = meta !== undefined;
            if (meta !== undefined) {
                pager.set(meta);
                draw(next, keptId);
            } else {
                all = next;
                showLocalPage(keptId);
            }
        },
        showLoading(): void {
            if (hasRows || isLoading) return;
            settle();
            isLoading = true;
            el.dataset['pending'] = '';
            table.setAttribute('aria-busy', 'true');
            loadingTimer = setTimeout(() => {
                const ghosts = Array.from({ length: PLACEHOLDER_ROWS }, placeholderRow);
                placeholder.replaceChildren(...ghosts);
                loadingStatus.textContent = t('Loading…');
            }, SLOW_LOAD_MS);
        },
        showLoadError(message, onRetry): boolean {
            if (hasRows) return false;
            settle();
            retry = onRetry;
            failureText.textContent = t('Could not load: {message}', { message });
            failure.hidden = false;
            return true;
        },
        handleKey(event): boolean {
            if (event.ctrlKey || event.metaKey || event.altKey) return false;
            if (event.key === 'ArrowDown') select(selected + 1);
            else if (event.key === 'ArrowUp') select(selected - 1);
            // While loading, Enter does nothing. With no row to open, it is left to the page.
            else if (event.key === 'Enter' && (retry !== null || isLoading || rows.length > 0)) {
                if (retry !== null) retry();
                else open();
            } else return false;
            event.preventDefault();
            return true;
        },
    };
}
