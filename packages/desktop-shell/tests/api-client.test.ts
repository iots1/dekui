import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiClient, ApiError } from '../src/api/api-client.service.ts';
import type { Fetch } from '../src/api/types/fetch.type.ts';
import { guardOf, isNumber, isText } from '../src/utils/guard.util.ts';
import type { Guard } from '../src/utils/types/guard.type.ts';

interface Item {
    id: string;
    qty: number;
}

const isItem: Guard<Item> = guardOf<Item>({ id: isText, qty: isNumber });

const UNREADABLE = /^The answer of the server could not be read \(HTTP \d{3}\)$/;

const status = { code: 200000, message: 'Request Succeeded' };
const meta = { timestamp: '2027-01-01T00:00:00.000Z' };
const links = { self: '/api/items' };
const resource = (attributes: object, id = '1'): object => ({ type: 'items', id, attributes });
const success = (data: unknown): object => ({ status, data, meta, links });
const pageOf = (data: unknown[]): object => {
    const size = data.length;
    const pagination = {
        page: 1,
        page_size: size,
        total: size,
        total_records: size,
        total_pages: 1,
    };
    return { status, data, meta: { ...meta, pagination }, links };
};

/** A server that gives these answers, one request after another. */
function answering(code: number, ...bodies: unknown[]): { api: ApiClient; asked: string[] } {
    const asked: string[] = [];
    const fetch: Fetch = (url, { method }) => {
        asked.push(`${method ?? ''} ${url}`);
        const body = bodies[asked.length - 1];
        const text = typeof body === 'string' ? body : JSON.stringify(body);
        return Promise.resolve(new Response(text, { status: code }));
    };
    return { api: new ApiClient({ baseUrl: '/api', fetch }), asked };
}

const isUnreadable =
    (httpStatus: number): ((error: unknown) => boolean) =>
    (error) =>
        error instanceof ApiError && error.status === httpStatus && UNREADABLE.test(error.message);

const file = (): File => new File(['%PDF'], 'a.pdf', { type: 'application/pdf' });

test('api: a record is handed on when it is what was promised', async () => {
    const { api } = answering(200, success(resource({ qty: 2 })));
    assert.deepEqual(await api.findOne('/items/1', isItem), { id: '1', qty: 2 });
});

test('api: an attribute cannot take the place of the id of the resource', async () => {
    const { api } = answering(200, success(resource({ id: 'other', qty: 2 })));
    assert.equal((await api.findOne('/items/1', isItem)).id, '1');
});

test('api: an answer that is not the envelope is an error, not a value', async () => {
    const data = resource({ qty: 2 });
    const wrong: unknown[] = [
        '<!doctype html>',
        {},
        { data, meta, links },
        { status, data, links },
        { status, data, meta },
        { status, data, meta, links: {} },
        { status: { code: '200000', message: 'ok' }, data, meta, links },
        success(null),
        success([data]),
        success({ type: 'items', id: 1, attributes: { qty: 2 } }),
        success({ type: 'items', id: '1' }),
    ];
    for (const body of wrong) {
        const { api } = answering(200, body);
        await assert.rejects(api.findOne('/items/1', isItem), isUnreadable(200));
    }
});

test('api: a record with a field missing or of another kind is refused by every call', async () => {
    for (const attributes of [{}, { qty: '2' }, { qty: null }]) {
        const data = resource(attributes);
        const one = (): ApiClient => answering(200, success(data)).api;
        await assert.rejects(one().findOne('/items/1', isItem), isUnreadable(200));
        await assert.rejects(one().create('/items', isItem, {}), isUnreadable(200));
        await assert.rejects(one().update('/items/1', isItem, {}), isUnreadable(200));
        const list = answering(200, success([resource({ qty: 1 }), data])).api;
        await assert.rejects(list.findAll('/items', isItem), isUnreadable(200));
        const paged = answering(200, pageOf([resource({ qty: 1 }), data])).api;
        await assert.rejects(paged.findPage('/items', isItem), isUnreadable(200));
    }
});

test('api: a page without its pagination is not a page', async () => {
    const { api } = answering(200, success([resource({ qty: 1 })]));
    await assert.rejects(api.findPage('/items', isItem), isUnreadable(200));
});

test('api: a pagination that lacks a field is not read past', async () => {
    const pagination = { page: 1, page_size: 1, total: '2', total_records: 2, total_pages: 2 };
    const body = { status, data: [resource({ qty: 1 })], meta: { ...meta, pagination }, links };
    const { api, asked } = answering(200, body);
    await assert.rejects(api.findAll('/items', isItem), isUnreadable(200));
    assert.equal(asked.length, 1);
});

test('api: an error of the server is told as it says, when it is the envelope', async () => {
    const source = { pointer: '/data/attributes/qty' };
    const errors = [{ code: 'VALIDATION_ERROR', title: 'Invalid', detail: 'too many', source }];
    const body = { status: { code: 400001, message: 'Validation Failed' }, errors, meta };
    await assert.rejects(
        answering(400, body).api.create('/items', isItem, {}),
        (error) =>
            error instanceof ApiError &&
            error.code === 400001 &&
            error.field === 'qty' &&
            error.message === 'Check what you typed: too many',
    );
});

test('api: an error of another shape still says what happened', async () => {
    for (const body of ['<h1>Bad Gateway</h1>', {}, { status, errors: 'none', meta }]) {
        const { api } = answering(502, body);
        await assert.rejects(api.remove('/items/1'), isUnreadable(502));
    }
});

test('api: a delete that is answered with nothing is done', async () => {
    for (const code of [200, 204]) {
        const { api, asked } = answering(code);
        await api.remove('/items/1');
        assert.deepEqual(asked, ['DELETE /api/items/1']);
    }
});

test('api: a delete that is answered with something must answer with the envelope', async () => {
    await answering(200, success(resource({}))).api.remove('/items/1');
    for (const body of ['<!doctype html>', {}, success(null)]) {
        const { api } = answering(200, body);
        await assert.rejects(api.remove('/items/1'), isUnreadable(200));
    }
});

test('api: only a delete may be answered with nothing', async () => {
    const one = (): ApiClient => answering(204).api;
    await assert.rejects(one().findOne('/items/1', isItem), isUnreadable(204));
    await assert.rejects(one().findAll('/items', isItem), isUnreadable(204));
    await assert.rejects(one().create('/items', isItem, {}), isUnreadable(204));
    await assert.rejects(one().update('/items/1', isItem, {}), isUnreadable(204));
    await assert.rejects(answering(500).api.remove('/items/1'), isUnreadable(500));
});

test('api: an upload stops at a ticket that lacks where to put the file', async () => {
    const { api, asked } = answering(200, success(resource({ object_key: 'items/1' })));
    await assert.rejects(api.upload('/items', isItem, file()), isUnreadable(200));
    assert.deepEqual(asked, ['POST /api/items/presign']);
});

test('api: a download link is text', async () => {
    const { api } = answering(200, success(resource({ url: 7 })));
    await assert.rejects(api.downloadUrl('/items/1'), isUnreadable(200));
});

/** A server that answers each request after `delayMs`, with a good record, whatever its signal. */
function slow(
    delayMs: number,
    timeoutMs?: number,
): { api: ApiClient; asked: string[]; signals: (AbortSignal | null | undefined)[] } {
    const asked: string[] = [];
    const signals: (AbortSignal | null | undefined)[] = [];
    const body = JSON.stringify(success(resource({ qty: 2 })));
    const fetch: Fetch = (url, { method, signal }) => {
        asked.push(`${method ?? ''} ${url}`);
        signals.push(signal);
        return new Promise((resolve) => {
            setTimeout(() => {
                resolve(new Response(body, { status: 200 }));
            }, delayMs);
        });
    };
    const options = timeoutMs === undefined ? {} : { timeoutMs };
    return { api: new ApiClient({ baseUrl: '/api', fetch, ...options }), asked, signals };
}

const isGivenUp = (error: unknown): boolean =>
    error instanceof ApiError && error.status === 0 && error.isAborted;

test('api: a read that is given up rejects at once, and says that nobody waits for it', async () => {
    const { api, asked } = slow(20);
    const reading = new AbortController();
    const read = api.findOne('/items/1', isItem, { signal: reading.signal });
    reading.abort();
    await assert.rejects(read, isGivenUp);
    assert.deepEqual(asked, ['GET /api/items/1']);
});

test('api: a read that was given up before it started asks nothing', async () => {
    const { api, asked } = slow(0);
    const signal = AbortSignal.abort();
    await assert.rejects(api.findOne('/items/1', isItem, { signal }), isGivenUp);
    await assert.rejects(api.findPage('/items', isItem, {}, { signal }), isGivenUp);
    await assert.rejects(api.findAll('/items', isItem, {}, { signal }), isGivenUp);
    assert.deepEqual(asked, []);
});

test('api: the request itself is told when its read is given up', async () => {
    const { api, signals } = slow(20);
    const reading = new AbortController();
    const read = api.findOne('/items/1', isItem, { signal: reading.signal });
    const isTold = (): boolean | undefined => signals[0]?.aborted;
    assert.equal(isTold(), false);
    reading.abort();
    await assert.rejects(read, isGivenUp);
    assert.equal(isTold(), true);
});

test('api: a list that is read page by page stops at the page it was given up on', async () => {
    const asked: string[] = [];
    const reading = new AbortController();
    const pagination = { page: 1, page_size: 1, total: 3, total_records: 3, total_pages: 3 };
    const page = { status, data: [resource({ qty: 2 })], meta: { ...meta, pagination }, links };
    const fetch: Fetch = (url) => {
        asked.push(url);
        if (asked.length === 2) reading.abort();
        return Promise.resolve(new Response(JSON.stringify(page), { status: 200 }));
    };
    const api = new ApiClient({ baseUrl: '/api', fetch });
    await assert.rejects(api.findAll('/items', isItem, {}, { signal: reading.signal }), isGivenUp);
    assert.equal(asked.length, 2);
});

test('api: an answer that takes too long is an error that the user is told', async () => {
    const { api } = slow(40, 5);
    await assert.rejects(
        api.findOne('/items/1', isItem),
        (error) =>
            error instanceof ApiError &&
            error.status === 0 &&
            !error.isAborted &&
            error.message === 'The server took too long to answer',
    );
    await assert.rejects(api.create('/items', isItem, {}), { status: 0, isAborted: false });
});

test('api: an answer in time is read, with or without a signal', async () => {
    const { api } = slow(5, 1000);
    const { signal } = new AbortController();
    assert.deepEqual(await api.findOne('/items/1', isItem, { signal }), { id: '1', qty: 2 });
    assert.deepEqual(await api.findOne('/items/1', isItem), { id: '1', qty: 2 });
});

test('api: a server that cannot be reached is not a read that was given up', async () => {
    const fetch: Fetch = () => Promise.reject(new TypeError('Failed to fetch'));
    const api = new ApiClient({ baseUrl: '/api', fetch });
    const { signal } = new AbortController();
    await assert.rejects(api.findOne('/items/1', isItem, { signal }), {
        status: 0,
        isAborted: false,
        message: 'Cannot reach the server',
    });
});

test('api: the bytes of an upload are waited for as long as they take', async () => {
    const ticket = success(resource({ upload_url: '/store/a.pdf', object_key: 'items/a.pdf' }));
    const record = success(resource({ qty: 2 }));
    const fetch: Fetch = (url, { method }) => {
        const answer = (body: object | null, afterMs: number): Promise<Response> =>
            new Promise((resolve) => {
                setTimeout(() => {
                    resolve(new Response(body === null ? null : JSON.stringify(body)));
                }, afterMs);
            });
        if (method === 'PUT') return answer(null, 40);
        return answer(url.endsWith('/presign') ? ticket : record, 0);
    };
    const api = new ApiClient({ baseUrl: '/api', fetch, timeoutMs: 20 });
    assert.deepEqual(await api.upload('/items', isItem, file()), { id: '1', qty: 2 });
});
