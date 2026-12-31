import { h, uid } from '../core/dom.util.ts';
import { t } from '../i18n/shell.text.ts';
import type { ISort } from '../utils/interfaces/sort.interface.ts';
import { paginate } from '../utils/paginate.util.ts';
import { nextSort, sortParam, sortRows } from '../utils/sort.util.ts';
import type { SortDirection } from '../utils/types/sort-direction.type.ts';
import { PLACEHOLDER_ROWS, SLOW_LOAD_MS } from './constants/data-grid.constants.ts';
import type { IDataGridOptions } from './interfaces/data-grid-options.interface.ts';
import type { IDataGrid } from './interfaces/data-grid.interface.ts';
import { openMenu } from './menu.component.ts';
import { createPagination } from './pagination.component.ts';

/**
 * The one data table: driven from a search box, always paged.
 *
 * Paging is either local (hand setRows() every row) or by the server (hand setRows() one page
 * with `meta`, an IPageInfo, and load the page `onPage` asks for).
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
}: IDataGridOptions<Row>): IDataGrid<Row> {
    const id = uid('grid');
    let all: Row[] = [];
    let rows: Row[] = [];
    let selected = 0;
    let page = 1;
    let isServerPaged = false;
    /** Before the first rows nobody knows who pages them, so a choice is passed on. */
    const isAskedFor = (): boolean => isServerPaged || !hasRows;
    let sort: ISort | null = null;
    let hasRows = false;
    let isLoading = false;
    let retry: (() => void) | null = null;
    let loadingTimer: ReturnType<typeof setTimeout> | undefined;

    const tbody = h('tbody');
    // Apart from `tbody`, so that nothing here can be selected or opened.
    const placeholder = h('tbody', { class: 'grid__placeholder', 'aria-hidden': 'true' });
    const headings = columns.map((column, i) =>
        column.sort === undefined
            ? h('th', { scope: 'col' }, column.title)
            : h(
                  'th',
                  { scope: 'col', 'aria-sort': 'none' },
                  h(
                      'button',
                      {
                          type: 'button',
                          tabindex: -1,
                          onmousedown: (event) => event.preventDefault(),
                          onclick: () => sortBy(i),
                      },
                      column.title,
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
            if (isAskedFor()) {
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
                        onmousedown: (event) => {
                            event.preventDefault();
                            select(i);
                        },
                        ondblclick: open,
                    },
                    columns.map((column) =>
                        h('td', { class: column.className ?? '' }, column.render(row)),
                    ),
                ),
            ),
        );
        empty.hidden = rows.length > 0;
        const kept = rows.findIndex((row) => row.id === keptId);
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
    const byDirection = (index: number, shown: Record<SortDirection | 'none', string>): string =>
        shown[sort?.column === index ? sort.direction : 'none'];

    function sortBy(index: number): void {
        sort = nextSort(sort, index);
        headings.forEach((th, i) => {
            if (columns[i]?.sort === undefined) return;
            const names = { asc: 'ascending', desc: 'descending', none: 'none' };
            th.setAttribute('aria-sort', byDirection(i, names));
        });
        selected = 0;
        if (isAskedFor()) {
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
            items: columns.flatMap((column, i) =>
                column.sort === undefined
                    ? []
                    : [
                          {
                              title: `${column.title}${byDirection(i, marks)}`,
                              run: (): void => sortBy(i),
                          },
                      ],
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
        setRows(next, { meta, shouldReset = false } = {}): void {
            settle();
            hasRows = true;
            delete el.dataset['pending'];
            const keptId = shouldReset ? undefined : rows[selected]?.id;
            if (shouldReset) {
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
