import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiClient, ApiError } from '../src/api/api-client.service.ts';
import type { IErrorBody } from '../src/api/interfaces/error-body.interface.ts';
import type { IResource } from '../src/api/interfaces/resource.interface.ts';
import type { ISuccessBody } from '../src/api/interfaces/success-body.interface.ts';
import type { IMockResource } from '../src/mock/interfaces/mock-resource.interface.ts';
import { createMockFetch } from '../src/mock/mock-server.service.ts';
import { listed } from '../src/mock/query.util.ts';
import { uuidv7 } from '../src/mock/uuid.util.ts';
import { guardOf, isText } from '../src/utils/guard.util.ts';
import type { Guard } from '../src/utils/types/guard.type.ts';

const memory = (): Pick<Storage, 'getItem' | 'setItem'> => {
    const map = new Map<string, string>();
    return {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value): void => {
            map.set(key, value);
        },
    };
};

const items = (count: number): IMockResource => ({
    type: 'room-items',
    columns: ['code', 'name_th', 'name_en', 'qty', 'is_active'],
    required: ['code'],
    unique: ['code'],
    seed: () =>
        Promise.resolve(
            Array.from({ length: count }, (_, i) => ({
                code: `I${String(i + 1).padStart(3, '0')}`,
                name_th: `ของ ${i + 1}`,
                name_en: null,
                qty: i + 1,
                is_active: true,
            })),
        ),
});

const isRow: Guard<{ id: string }> = guardOf<{ id: string }>({ id: isText });

interface Sent<Body> {
    status: number;
    body: Body;
}

function server(count = 25): {
    send: <Body = ISuccessBody<IResource[]>>(
        method: string,
        path: string,
        body?: object,
    ) => Promise<Sent<Body>>;
    api: ApiClient;
} {
    const fetch = createMockFetch({
        resources: [items(count)],
        storage: memory(),
        prefix: 't.',
        basePath: '/api',
    });
    return {
        async send<Body>(method: string, path: string, body?: object): Promise<Sent<Body>> {
            const response = await fetch(`/api${path}`, {
                method,
                ...(body === undefined ? {} : { body: JSON.stringify(body) }),
            });
            return { status: response.status, body: (await response.json()) as Body };
        },
        api: new ApiClient({ baseUrl: '/api', fetch }),
    };
}

test('a list is an envelope of ten rows, with pagination and links', async () => {
    const { status, body } = await server().send('GET', '/room-items?page=2');
    assert.equal(status, 200);
    assert.deepEqual(body.status, { code: 200000, message: 'Request Succeeded' });
    assert.equal(body.data.length, 10);
    assert.equal(body.data[0]?.type, 'room-items');
    assert.equal(body.data[0].attributes['code'], 'I011');
    assert.equal('id' in body.data[0].attributes, false);
    assert.equal('is_deleted' in body.data[0].attributes, false);
    assert.deepEqual(body.meta.pagination, {
        page: 2,
        page_size: 10,
        total: 25,
        total_records: 25,
        total_pages: 3,
    });
    assert.deepEqual(body.links, {
        self: '/api/room-items?page=2&limit=10',
        first: '/api/room-items?page=1&limit=10',
        last: '/api/room-items?page=3&limit=10',
        prev: '/api/room-items?page=1&limit=10',
        next: '/api/room-items?page=3&limit=10',
    });
});

test('two columns of two languages come back as one field', async () => {
    const { body } = await server().send('GET', '/room-items?limit=1');
    const attributes = body.data[0]?.attributes ?? {};
    assert.deepEqual(attributes['name'], { th: 'ของ 1', en: null });
    assert.equal(attributes['name_th'], undefined);
});

test('filter, or, s and sort take `name.th` for `name_th`', async () => {
    const { send } = server();
    const codes = async (query: string): Promise<unknown[]> =>
        (await send('GET', `/room-items?${query}`)).body.data.map((r) => r.attributes['code']);
    assert.deepEqual(await codes('filter=code||$eq||I002'), ['I002']);
    assert.deepEqual(await codes('filter=qty||$gt||23'), ['I024', 'I025']);
    assert.deepEqual(await codes('or=code||$eq||I001&or=code||$eq||I003'), ['I001', 'I003']);
    assert.deepEqual(await codes('filter=name.th||$eq||ของ 4'), ['I004']);
    assert.deepEqual(await codes('s={"code":{"$in":"I005,I006"}}'), ['I005', 'I006']);
    assert.deepEqual(await codes('sort=qty:desc&limit=2'), ['I025', 'I024']);
});

test('a column that is empty matches no comparison, as in SQL', () => {
    const rows = [
        { id: 'none', end_date: null },
        { id: 'unset' },
        { id: 'may', end_date: '2027-05-01' },
    ];
    const ids = (operator: string): string[] => {
        const query = new URLSearchParams({ filter: `end_date||${operator}||2027-05-01` });
        return listed(rows, query, ['end_date']).rows.map(({ id }) => id);
    };
    assert.deepEqual(ids('$gt'), []);
    assert.deepEqual(ids('$gte'), ['may']);
    assert.deepEqual(ids('$lt'), []);
    assert.deepEqual(ids('$lte'), ['may']);
});

test('`s` is an object: an array is refused', async () => {
    const { status, body } = await server().send<IErrorBody>('GET', '/room-items?s=[]');
    assert.equal(status, 400);
    assert.equal(body.errors[0]?.source?.parameter, 's');
});

test('an unknown parameter or field is refused, naming the parameter', async () => {
    const { send } = server();
    for (const [query, parameter] of [
        ['nope=1', 'nope'],
        ['sort=nope:asc', 'sort'],
        ['filter=code||$nope||1', 'filter'],
        ['limit=9999', 'limit'],
    ] as const) {
        const { status, body } = await send<IErrorBody>('GET', `/room-items?${query}`);
        assert.equal(status, 400);
        assert.equal(body.status.code, 400002);
        assert.equal(body.errors[0]?.source?.parameter, parameter);
        assert.equal('data' in body, false);
    }
});

test('a limit over 500 is cut short and flagged, and findAll reads the other pages', async () => {
    const { send, api } = server(1100);
    const { body } = await send('GET', '/room-items?limit=600');
    assert.equal(body.status.code, 200002);
    assert.equal(body.data.length, 500);
    assert.equal(body.meta.pagination?.is_large_dataset, true);
    assert.equal((await api.findAll('/room-items', isRow)).length, 1100);
});

test('findPage reads one page of the rows that match, with the total of all of them', async () => {
    const { api } = server();
    const isCoded: Guard<{ id: string; code: string }> = guardOf<{ id: string; code: string }>({
        id: isText,
        code: isText,
    });
    const { rows, pagination } = await api.findPage('/room-items', isCoded, {
        filter: ['qty||$gt||10'],
        sort: 'qty:desc',
        page: 2,
        limit: 3,
    });
    assert.deepEqual(
        rows.map(({ code }) => code),
        ['I022', 'I021', 'I020'],
    );
    assert.deepEqual(pagination, {
        page: 2,
        page_size: 3,
        total: 15,
        total_records: 15,
        total_pages: 5,
    });
    const none = await api.findPage('/room-items', isCoded, { filter: ['code||$eq||nothing'] });
    assert.deepEqual([none.rows, none.pagination.total], [[], 0]);
});

test('$digits matches a number by its digits, however either side is punctuated', async () => {
    const { send } = server(0);
    for (const code of ['088-901 2308', '(083) 456', 'none'])
        await send('POST', '/room-items', { code });
    const found = async (value: string): Promise<unknown[]> => {
        const query = new URLSearchParams({ filter: `code||$digits||${value}` });
        const { body } = await send('GET', `/room-items?${query.toString()}`);
        return body.data.map((row) => row.attributes['code']);
    };
    assert.deepEqual(await found('8890123'), ['088-901 2308']);
    assert.deepEqual(await found('083-4'), ['(083) 456']);
    assert.deepEqual(await found('999'), []);
    // Without a digit there is nothing to look for, so nothing is found, not everything.
    assert.deepEqual(await found('+ ()'), []);
    assert.deepEqual(await found(''), []);
});

test('a body is written flat or nested, and a flat key wins', async () => {
    const { send } = server(0);
    const created = await send<ISuccessBody<IResource>>('POST', '/room-items', {
        code: 'A',
        name: { th: 'ก', en: 'ignored' },
        name_en: 'A',
        secret: 'dropped',
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.status.code, 201000);
    assert.deepEqual(created.body.data.attributes['name'], { th: 'ก', en: 'A' });
    assert.equal(created.body.data.attributes['secret'], undefined);
    assert.equal(created.body.meta.warnings?.[0]?.code, 'LOCALIZED_INPUT_IGNORED');
    assert.equal(created.body.links.self, `/api/room-items/${created.body.data.id}`);

    const changed = await send<ISuccessBody<IResource>>(
        'PUT',
        `/room-items/${created.body.data.id}`,
        { name: { en: null } },
    );
    assert.deepEqual(changed.body.data.attributes['name'], { th: 'ก', en: null });
});

test('a missing or taken value is refused, pointing at the field', async () => {
    const { send, api } = server(1);
    const missing = await send<IErrorBody>('POST', '/room-items', {});
    assert.equal(missing.body.status.code, 400001);
    assert.equal(missing.body.errors[0]?.source?.pointer, '/data/attributes/code');
    const taken = await send<IErrorBody>('POST', '/room-items', { code: 'I001' });
    assert.equal(taken.status, 409);
    assert.equal(taken.body.errors[0]?.code, '23505');
    await assert.rejects(
        api.create('/room-items', isRow, { code: 'I001' }),
        (error) => error instanceof ApiError && error.status === 409 && error.field === 'code',
    );
});

test('a removed row is gone from the list, and removing it again is 404', async () => {
    const { send, api } = server(2);
    const [first] = await api.findAll('/room-items', isRow);
    const path = `/room-items/${first?.id ?? ''}`;
    await api.remove(path);
    assert.equal((await api.findAll('/room-items', isRow)).length, 1);
    const again = await send<IErrorBody>('DELETE', path);
    assert.equal(again.status, 404);
    assert.equal(again.body.status.code, 404000);
    assert.equal(again.body.errors[0]?.code, 'NOT_FOUND');
});

test('an id is a UUID v7 that sorts by age', () => {
    const early = uuidv7(Date.UTC(2026, 0, 1));
    assert.match(early, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.ok(early < uuidv7(Date.UTC(2026, 0, 2)));
});

test('a column nothing was written in is answered as null, as a database does', async () => {
    const seed = (): Promise<unknown> => Promise.resolve([{ code: 'A' }]);
    const resources = [{ ...items(0), seed }];
    const fetch = createMockFetch({ resources, storage: memory(), prefix: '', basePath: '/api' });
    const response = await fetch('/api/room-items', { method: 'GET' });
    const body = (await response.json()) as ISuccessBody<IResource[]>;
    const attributes = body.data[0]?.attributes ?? {};
    assert.deepEqual(
        [attributes['name'], attributes['qty'], attributes['is_active']],
        [{ th: null, en: null }, null, null],
    );
});
