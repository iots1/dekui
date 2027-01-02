/**
 * A list that the server searches, sorts and pages. Only the answer to the latest question is shown,
 * a read that is not wanted any more is given up, and a key meant for its rows waits until they are
 * there.
 */
import type { IPagedRows } from '../api/interfaces/paged-rows.interface.ts';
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
