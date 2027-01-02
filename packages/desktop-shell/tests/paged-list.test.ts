import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import type { IPagedRows } from '../src/api/interfaces/paged-rows.interface.ts';
import { SEARCH_DELAY_MS } from '../src/pages/constants/paged-list.constants.ts';
import type { IListQuery } from '../src/pages/interfaces/list-query.interface.ts';
import { createPagedList } from '../src/pages/paged-list.util.ts';
import type { HeldKey } from '../src/pages/types/held-key.type.ts';

interface Asked {
    query: IListQuery;
    /** What gives this read up. */
    signal: AbortSignal;
    answer: (rows: string[], total?: number) => Promise<void>;
    fail: () => Promise<void>;
}

/** Lets every promise that can go on do so. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

/** A list over a server that answers when the test says so. */
function setUp(t: TestContext): {
    list: ReturnType<typeof createPagedList<IPagedRows<string>, HeldKey>>;
    asked: Asked[];
    log: string[];
    type: (text: string) => void;
    press: (key: string) => boolean;
} {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const asked: Asked[] = [];
    const log: string[] = [];
    let typed = '';
    const list = createPagedList<IPagedRows<string>, HeldKey>({
        grid: {
            pageSize: 2,
            sortParam: undefined,
            showLoading: () => undefined,
            handleKey: (event) => {
                log.push(`key ${event.key}`);
                return true;
            },
        },
        keyword: () => typed,
        read: (query, signal) =>
            new Promise((resolve, reject) => {
                asked.push({
                    query,
                    signal,
                    async answer(rows, total = rows.length): Promise<void> {
                        const pagination = {
                            page: query.page,
                            page_size: query.limit,
                            total,
                            total_records: total,
                            total_pages: Math.ceil(total / query.limit),
                        };
                        resolve({ rows, pagination });
                        await settled();
                    },
                    async fail(): Promise<void> {
                        reject(new Error('down'));
                        await settled();
                    },
                });
            }),
        show: ({ rows }, shouldReset) => {
            log.push(`show ${rows.join(',')}${shouldReset ? ' from the top' : ''}`);
        },
        onError: () => log.push('error'),
        onNothing: () => log.push('nothing'),
    });
    return {
        list,
        asked,
        log,
        type: (text): void => {
            typed = text;
            list.search();
        },
        press: (key): boolean =>
            list.hold({
                key,
                ctrlKey: false,
                metaKey: false,
                altKey: false,
                preventDefault: () => undefined,
            }),
    };
}

const queries = (asked: Asked[]): [number, string][] =>
    asked.map(({ query }) => [query.page, query.search]);

test('typing asks once, when it pauses, for the first page of what was typed', (t) => {
    const { asked, type } = setUp(t);
    type('h');
    t.mock.timers.tick(SEARCH_DELAY_MS - 1);
    type(' hana ');
    t.mock.timers.tick(SEARCH_DELAY_MS - 1);
    assert.equal(asked.length, 0);
    t.mock.timers.tick(1);
    assert.deepEqual(queries(asked), [[1, 'hana']]);
});

test('an answer that arrives after a newer question is dropped', async (t) => {
    const { list, asked, log } = setUp(t);
    void list.reload();
    list.turn(2);
    await asked[1]?.answer(['c'], 3);
    await asked[0]?.answer(['a', 'b'], 3);
    assert.deepEqual(log, ['show c from the top']);
});

test('a reload keeps the page and the highlighted row', async (t) => {
    const { list, asked, log } = setUp(t);
    list.turn(2);
    await asked[0]?.answer(['c'], 3);
    void list.reload();
    await asked[1]?.answer(['c'], 3);
    assert.deepEqual(queries(asked), [
        [2, ''],
        [2, ''],
    ]);
    assert.deepEqual(log, ['show c from the top', 'show c']);
});

test('when the last page has lost its rows, the one before it is shown', async (t) => {
    const { list, asked, log } = setUp(t);
    list.turn(3);
    await asked[0]?.answer([], 4);
    await asked[1]?.answer(['c', 'd'], 4);
    assert.deepEqual(queries(asked), [
        [3, ''],
        [2, ''],
    ]);
    assert.deepEqual(log, ['show c,d from the top']);
});

test('keys meant for the new rows wait for them, and nothing follows Enter', async (t) => {
    const { list, asked, log, type, press } = setUp(t);
    assert.equal(press('Enter'), false, 'nothing is waited for');
    type('h');
    assert.equal(press('a'), false);
    assert.equal(press('ArrowDown'), true);
    assert.equal(press('Enter'), true);
    assert.equal(press('Enter'), true);
    list.whenShown(() => log.push('delete'));
    // The pause is not waited out once a key asks for the rows.
    assert.deepEqual(queries(asked), [[1, 'h']]);
    assert.equal(log.length, 0);
    await asked[0]?.answer(['a', 'b']);
    assert.deepEqual(log, ['show a,b from the top', 'key ArrowDown', 'key Enter']);
    list.whenShown(() => log.push('now'));
    assert.equal(log.at(-1), 'now');
});

test('what acts on a row is dropped when the question changes again, or fails', async (t) => {
    const { list, asked, log, type } = setUp(t);
    type('h');
    list.whenShown(() => log.push('first'));
    type('ha');
    await asked[0]?.answer(['a']);
    t.mock.timers.tick(SEARCH_DELAY_MS);
    list.whenShown(() => log.push('second'));
    await asked[1]?.fail();
    // The rows are still those of another question: asking to act on one asks for them again.
    list.whenShown(() => log.push('third'));
    await asked[2]?.answer(['b']);
    assert.deepEqual(log, ['error', 'show b from the top', 'third']);
});

test('what was asked of the rows of one question is not run on those of the next', async (t) => {
    const { list, asked, log, type } = setUp(t);
    type('h');
    list.whenShown(() => log.push('delete'));
    type('ha');
    t.mock.timers.tick(SEARCH_DELAY_MS);
    await asked[1]?.answer(['a']);
    assert.deepEqual(log, ['show a from the top']);
});

test('a newer question gives up the read before it, and not its own', async (t) => {
    const { list, asked } = setUp(t);
    void list.reload();
    list.turn(2);
    assert.deepEqual(
        asked.map(({ signal }) => signal.aborted),
        [true, false],
    );
    await asked[1]?.answer(['c'], 3);
    assert.equal(asked[1]?.signal.aborted, false, 'an answer that is shown was not given up');
});

test('a page that is gone gives up its read, and says nothing of how it ends', async (t) => {
    for (const end of ['answer', 'fail'] as const) {
        const { list, asked, log } = setUp(t);
        void list.reload();
        list.close();
        const [read] = asked;
        assert.equal(read?.signal.aborted, true);
        await (end === 'answer' ? read.answer(['a']) : read.fail());
        assert.deepEqual(log, [], end);
        t.mock.timers.reset();
    }
});

test('a page that is gone asks nothing more', async (t) => {
    const { list, asked, log, type } = setUp(t);
    type('h');
    list.close();
    t.mock.timers.tick(SEARCH_DELAY_MS);
    // As a form does that was saved after its window had closed.
    void list.reload();
    list.turn(2);
    list.resort();
    type('ha');
    t.mock.timers.tick(SEARCH_DELAY_MS);
    list.whenShown(() => log.push('act'));
    await settled();
    assert.equal(asked.length, 0);
    assert.deepEqual(log, []);
});
