/**
 * What a list page that the server pages shares, written to src/shared/ with the other shared files.
 */

/** By path, from src/shared/. */
export const pagedListFiles: Record<string, string> = {
    'domain/interfaces/list-query.interface.ts': `/** What a list page asks a server: one page of what the search box finds, in an order. */
export interface IListQuery {
    page: number;
    limit: number;
    /** As the API writes it, \`field:asc\`; undefined is the list's own order. */
    sort: string | undefined;
    search: string;
}
`,
    'presenter/constants/paged-list.constants.ts': `/** How long typing has to pause before the server is asked. */
export const SEARCH_DELAY_MS = 200;

/** The keys of the search box that act on the rows, so wait for the rows they are meant for. */
export const ROW_KEYS: readonly string[] = ['ArrowUp', 'ArrowDown', 'Enter'];
`,
    'presenter/types/held-key.type.ts': `/** What of a key press tells whether it has to wait. */
export type HeldKey = Pick<
    KeyboardEvent,
    'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'preventDefault'
>;
`,
    'presenter/interfaces/paged-grid.interface.ts': `import type { HeldKey } from '../types/held-key.type.ts';

/** What a paged list uses of the data grid. */
export interface IPagedGrid<Key extends HeldKey> {
    readonly pageSize: number;
    readonly sortParam: string | undefined;
    showLoading: () => void;
    handleKey: (event: Key) => boolean;
}
`,
    'presenter/interfaces/paged-list.interface.ts': `import type { HeldKey } from '../types/held-key.type.ts';

export interface IPagedList<Key extends HeldKey> {
    /** Asks for the page again and keeps the highlighted row, as after a write. */
    reload: () => Promise<void>;
    /** The search box or a filter changed: the first page is asked for, after a pause. */
    search: () => void;
    turn: (page: number) => void;
    /** The order changed: the first page again. */
    resort: () => void;
    /**
     * Runs what acts on the highlighted row: at once, or when the grid shows the answer to what was
     * last asked. It is dropped when that answer does not come.
     */
    whenShown: (action: () => void) => void;
    /** Takes a key of the search box that would act on rows about to be replaced. */
    hold: (event: Key) => boolean;
    /** The page is gone, so its \`onClose\`: the read on its way is given up, and none follows. */
    close: () => void;
}
`,
    'presenter/interfaces/paged-list-options.interface.ts': `import type { IPagedRows } from '@dekui/desktop-shell';

import type { IListQuery } from '../../domain/interfaces/list-query.interface.ts';
import type { HeldKey } from '../types/held-key.type.ts';
import type { IPagedGrid } from './paged-grid.interface.ts';

export interface IPagedListOptions<Answer extends IPagedRows<unknown>, Key extends HeldKey> {
    grid: IPagedGrid<Key>;
    /** What is in the search box now. */
    keyword: () => string;
    /**
     * \`signal\` gives the read up, when a newer question is asked or the page is gone: hand it to
     * every request that the read makes.
     */
    read: (query: IListQuery, signal: AbortSignal) => Promise<Answer>;
    /** Given the answer to the latest question only. */
    show: (answer: Answer, shouldReset: boolean) => void;
    onError: (error: unknown) => void;
    /** Enter in the search box found no row to open. */
    onNothing?: () => void;
}
`,
    'presenter/interfaces/latest.interface.ts': `/** Questions whose answers come in any order, of which only the last one asked counts. */
export interface ILatest {
    /** Starts a question. What it returns says whether it is still the latest one. */
    ask: () => () => boolean;
    /** The answers that are on their way are not wanted any more. */
    drop: () => void;
}
`,
    'presenter/latest.util.ts': `/** Which answer is stale: all but the one to the latest question. */
import type { ILatest } from './interfaces/latest.interface.ts';

export function createLatest(): ILatest {
    let asked = 0;
    return {
        ask(): () => boolean {
            asked += 1;
            const question = asked;
            return () => question === asked;
        },
        drop(): void {
            asked += 1;
        },
    };
}
`,
    'presenter/paged-list.util.ts': `/**
 * A list that the server searches, sorts and pages. Only the answer to the latest question is shown,
 * a read that is not wanted any more is given up, and a key meant for its rows waits until they are
 * there.
 */
import type { IPagedRows } from '@dekui/desktop-shell';

import { ROW_KEYS, SEARCH_DELAY_MS } from './constants/paged-list.constants.ts';
import type { IPagedListOptions } from './interfaces/paged-list-options.interface.ts';
import type { IPagedList } from './interfaces/paged-list.interface.ts';
import { createLatest } from './latest.util.ts';
import type { HeldKey } from './types/held-key.type.ts';

export function createPagedList<Answer extends IPagedRows<unknown>, Key extends HeldKey>({
    grid,
    keyword,
    read,
    show,
    onError,
    onNothing,
}: IPagedListOptions<Answer, Key>): IPagedList<Key> {
    let page = 1;
    /** Whether the search, page or order has changed since what the grid shows was asked. */
    let isStale = false;
    /** Whether the latest question is on its way. */
    let isAsking = false;
    const questions = createLatest();
    /** Gives up the read that is on its way. */
    let reading: AbortController | undefined;
    /** The page is gone: nothing is asked for it any more. */
    let isGone = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let held: (() => void)[] = [];
    /** Nothing is held after what acts on a row: a second Enter would open a second dialog. */
    let isClosed = false;

    function takeHeld(): (() => void)[] {
        const waiting = held;
        held = [];
        isClosed = false;
        return waiting;
    }

    /** What is on its way, or waiting for the typing to pause, is not wanted any more. */
    function forget(): void {
        clearTimeout(timer);
        timer = undefined;
        questions.drop();
        isAsking = false;
        reading?.abort();
        reading = undefined;
    }

    async function ask(): Promise<void> {
        if (isGone) return;
        forget();
        const isLatest = questions.ask();
        const asking = new AbortController();
        reading = asking;
        isAsking = true;
        grid.showLoading();
        let answer: Answer;
        try {
            const { pageSize: limit, sortParam: sort } = grid;
            const query = { page, limit, sort, search: keyword().trim() };
            answer = await read(query, asking.signal);
        } catch (error) {
            // A read that was given up ends here too: it has nothing to tell.
            if (!isLatest()) return;
            isAsking = false;
            takeHeld();
            onError(error);
            return;
        }
        if (!isLatest()) return;
        const lastPage = Math.max(1, Math.ceil(answer.pagination.total / grid.pageSize));
        // The rows of the last page are gone, as after a delete.
        if (answer.rows.length === 0 && page > lastPage) {
            page = lastPage;
            await ask();
            return;
        }
        isAsking = false;
        show(answer, isStale);
        isStale = false;
        for (const run of takeHeld()) run();
    }

    function change(next: number): void {
        page = next;
        isStale = true;
        takeHeld();
    }

    /** Asks now what would have been asked after the pause, or again what failed. */
    function hurry(): void {
        if (timer !== undefined || !isAsking) void ask();
    }

    return {
        reload: ask,
        search(): void {
            change(1);
            forget();
            timer = setTimeout(() => void ask(), SEARCH_DELAY_MS);
        },
        turn(next): void {
            change(next);
            void ask();
        },
        resort(): void {
            change(1);
            void ask();
        },
        whenShown(action): void {
            if (!isStale) {
                action();
                return;
            }
            if (isClosed) return;
            held.push(action);
            isClosed = true;
            hurry();
        },
        hold(event): boolean {
            const isModified = event.ctrlKey || event.metaKey || event.altKey;
            if (!isStale || isModified || !ROW_KEYS.includes(event.key)) return false;
            event.preventDefault();
            if (isClosed) return true;
            held.push(() => {
                if (!grid.handleKey(event) && event.key === 'Enter') onNothing?.();
            });
            isClosed = event.key === 'Enter';
            hurry();
            return true;
        },
        close(): void {
            isGone = true;
            forget();
            takeHeld();
        },
    };
}
`,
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
