import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiClient, ApiError } from '../src/api/api-client.service.ts';
import { isErrorBody, isResource, successBodyOf } from '../src/api/envelope.util.ts';
import type { IResource } from '../src/api/interfaces/resource.interface.ts';
import { createTranslator } from '../src/i18n/i18n.util.ts';
import { MOCK_ANYONE } from '../src/mock/constants/access.constants.ts';
import type { IMockResource } from '../src/mock/interfaces/mock-resource.interface.ts';
import type { IMockRow } from '../src/mock/interfaces/mock-row.interface.ts';
import { createMemoryFiles } from '../src/mock/mock-files.store.ts';
import { createMockFetch } from '../src/mock/mock-server.service.ts';
import type { MockRowsOf } from '../src/mock/types/mock-rows-of.type.ts';
import type { MockSession } from '../src/mock/types/mock-session.type.ts';
import { guardOf, isText, listOf } from '../src/utils/guard.util.ts';
import type { Guard } from '../src/utils/types/guard.type.ts';

interface Sent {
    status: number;
    code: number;
    error: string | undefined;
    rows: IResource[];
}

type Send = (method: string, path: string, body?: object) => Promise<Sent>;

const isAnswer = successBodyOf(
    (data: unknown): data is IResource | IResource[] =>
        isResource(data) || listOf(isResource)(data),
);

const seed = (): Promise<unknown> =>
    Promise.resolve([
        { id: 'a', code: 'A', status: 'OPEN', owner: 'mine' },
        { id: 'b', code: 'B', status: 'OPEN', owner: 'theirs' },
    ]);

const tasks: IMockResource = {
    type: 'tasks',
    columns: ['code', 'status', 'owner'],
    required: ['code'],
    seed,
    permissions: {
        read: ['task:read', 'task:audit'],
        create: 'task:create',
        // One PUT, two actions: closing a task is not the same right as changing it.
        update: ({ values, changed }) =>
            changed.includes('status') && values['status'] === 'CLOSED'
                ? 'task:close'
                : 'task:update',
        delete: ({ row }) => (row?.['owner'] === 'mine' ? 'task:delete' : []),
    },
};

/** A mock over one storage, and the same tables asked by somebody with no restrictions. */
function server(
    user: MockSession | undefined,
    resources: IMockResource[] = [tasks],
): { send: Send; all: Send; api: ApiClient; stored: Map<string, string> } {
    const stored = new Map<string, string>();
    const files = createMemoryFiles();
    const storage = {
        getItem: (key: string): string | null => stored.get(key) ?? null,
        setItem: (key: string, value: string): void => {
            stored.set(key, value);
        },
    };
    const options = { resources, storage, files, prefix: '', basePath: '/api' };
    const fetch = createMockFetch({ ...options, session: () => user });
    const sendBy =
        (answer: typeof fetch): Send =>
        async (method, path, body) => {
            const response = await answer(`/api${path}`, {
                method,
                ...(body === undefined ? {} : { body: JSON.stringify(body) }),
            });
            const { status } = response;
            const json: unknown = await response.json();
            if (isErrorBody(json)) {
                const [first] = json.errors;
                return { status, code: json.status.code, error: first?.code, rows: [] };
            }
            assert.ok(isAnswer(json));
            return { status, code: json.status.code, error: undefined, rows: [json.data].flat() };
        };
    return {
        send: sendBy(fetch),
        all: sendBy(createMockFetch(options)),
        api: new ApiClient({ baseUrl: '/api', fetch }),
        stored,
    };
}

const holding = (...permissions: string[]): MockSession => ({ permissions });

const attributesOf = async (send: Send, path: string): Promise<unknown> =>
    (await send('GET', path)).rows[0]?.attributes;

const writes = [
    { method: 'POST', path: '/tasks', body: { code: 'C' }, need: 'task:create' },
    { method: 'PUT', path: '/tasks/a', body: { code: 'Z' }, need: 'task:update' },
    { method: 'PUT', path: '/tasks/a', body: { status: 'CLOSED' }, need: 'task:close' },
    { method: 'DELETE', path: '/tasks/a', body: undefined, need: 'task:delete' },
];

test('a write without its permission answers 403 and changes nothing', async () => {
    for (const { method, path, body, need } of writes) {
        const others = writes.map((write) => write.need).filter((other) => other !== need);
        const { send, all } = server(holding('task:read', ...others));
        const before = (await all('GET', '/tasks')).rows;
        const answer = await send(method, path, body);
        assert.deepEqual([answer.status, answer.code, answer.error], [403, 403000, 'FORBIDDEN']);
        assert.deepEqual((await all('GET', '/tasks')).rows, before, `${method} ${need}`);
    }
});

test('a write with its permission is done', async () => {
    for (const { method, path, body, need } of writes) {
        const answer = await server(holding(need)).send(method, path, body);
        assert.ok(answer.status < 300, `${method} ${need}`);
    }
});

test('a rule is told the stored row, and may allow nobody', async () => {
    const answer = await server(holding('task:delete')).send('DELETE', '/tasks/b');
    assert.equal(answer.status, 403);
});

test('reading needs one of the permissions named, for the list and for a row', async () => {
    for (const permission of ['task:read', 'task:audit']) {
        const { send } = server(holding(permission));
        assert.equal((await send('GET', '/tasks')).rows.length, 2);
        assert.equal((await send('GET', '/tasks/a')).status, 200);
    }
    const { send } = server(holding('task:create'));
    assert.equal((await send('GET', '/tasks')).status, 403);
    assert.equal((await send('GET', '/tasks/a')).status, 403);
});

test('a permission is asked for before the values are looked at', async () => {
    const answer = await server(holding()).send('POST', '/tasks', {});
    assert.equal(answer.status, 403);
});

test('what names no permission is closed to a session that has a list', async () => {
    const open: IMockResource = { type: 'notes', columns: ['code'], seed };
    const readOnly: IMockResource = { ...open, type: 'memos', permissions: { read: 'memo:read' } };
    const { send } = server(holding('memo:read'), [open, readOnly]);
    assert.equal((await send('GET', '/notes')).status, 403);
    assert.equal((await send('POST', '/notes', { code: 'C' })).status, 403);
    assert.equal((await send('GET', '/memos')).status, 200);
    assert.equal((await send('PUT', '/memos/a', { code: 'C' })).status, 403);
});

test('a user without a permissions list has no access control', async () => {
    const { send } = server({});
    assert.equal((await send('GET', '/tasks')).status, 200);
    assert.equal((await send('DELETE', '/tasks/b')).status, 200);
});

test('a mock that is not told who is asking lets everything through', async () => {
    const { all } = server(undefined);
    assert.equal((await all('GET', '/tasks')).status, 200);
    assert.equal((await all('DELETE', '/tasks/b')).status, 200);
});

test('before anybody is signed in, only what anyone may do is answered', async () => {
    const notices: IMockResource = {
        type: 'notices',
        columns: ['code'],
        seed,
        permissions: { read: MOCK_ANYONE },
    };
    const { send } = server(undefined, [tasks, notices]);
    assert.equal((await send('GET', '/notices')).status, 200);
    // Not 403: the server does not know who asks, which is another answer than "you may not".
    const refused = [await send('GET', '/tasks'), await send('POST', '/notices', { code: 'C' })];
    for (const { status, code, error } of refused) {
        assert.deepEqual([status, code, error], [401, 401000, 'UNAUTHORIZED']);
    }
});

const conditional: MockSession = {
    permissions: [],
    conditional_permissions: ['task:read', 'task:update'],
};

test('a permission held under a condition counts where the table gives no condition', async () => {
    const { send } = server(conditional);
    assert.equal((await send('GET', '/tasks')).rows.length, 2);
    assert.equal((await send('PUT', '/tasks/b', { code: 'Z' })).status, 200);
});

test('a condition is weighed for each row, and may read other tables', async () => {
    const owners: IMockResource = {
        type: 'owners',
        columns: ['code'],
        seed: () => Promise.resolve([{ id: 'me', code: 'mine' }]),
    };
    const isMine: IMockResource = {
        ...tasks,
        conditions: Object.fromEntries(
            ['task:read', 'task:update'].map((permission) => [
                permission,
                async (row: IMockRow, rowsOf: MockRowsOf): Promise<boolean> =>
                    (await rowsOf('owners')).some(({ code }) => code === row['owner']),
            ]),
        ),
    };
    const { send, all } = server(conditional, [isMine, owners]);
    const listed = (await send('GET', '/tasks')).rows.map(({ id }) => id);
    assert.deepEqual(listed, ['a']);
    assert.equal((await send('GET', '/tasks/b')).status, 403);
    assert.equal((await send('PUT', '/tasks/a', { code: 'Z' })).status, 200);
    const before = await attributesOf(all, '/tasks/b');
    assert.equal((await send('PUT', '/tasks/b', { code: 'Z' })).status, 403);
    assert.deepEqual(await attributesOf(all, '/tasks/b'), before);
});

test('files: a refused ticket, link or removal leaves the file where it was', async () => {
    const scans: IMockResource = {
        type: 'scans',
        columns: ['object_key', 'file_name', 'content_type', 'size'],
        holdsFiles: true,
        permissions: {
            read: 'scan:read',
            create: 'scan:create',
            delete: 'scan:delete',
            download: 'scan:open',
        },
    };
    const user: MockSession = { permissions: ['scan:read', 'scan:create'] };
    const { api, send } = server(user, [scans]);
    const isScan: Guard<{ id: string }> = guardOf<{ id: string }>({ id: isText });
    const file = new File(['%PDF-1.7'], 'a.pdf', { type: 'application/pdf' });
    const { id } = await api.upload('/scans', isScan, file);
    await assert.rejects(api.downloadUrl(`/scans/${id}`), { status: 403 });
    await assert.rejects(api.remove(`/scans/${id}`), { status: 403 });
    assert.equal((await send('GET', '/scans')).rows.length, 1);
    user.permissions = ['scan:open'];
    assert.match(await api.downloadUrl(`/scans/${id}`), /^blob:/);
    await assert.rejects(api.upload('/scans', isScan, file), { status: 403 });
});

test('files: a right to download one record does not reach the file of another', async () => {
    const scans: IMockResource = {
        type: 'scans',
        columns: ['owner', 'object_key', 'file_name', 'content_type', 'size'],
        holdsFiles: true,
        permissions: { read: 'scan:read', create: 'scan:create', download: 'scan:open' },
        conditions: {
            'scan:open': (row: IMockRow): Promise<boolean> =>
                Promise.resolve(row['owner'] === 'mine'),
        },
    };
    const user: MockSession = { permissions: ['scan:read', 'scan:create'] };
    const { api } = server(user, [scans]);
    const isScan = guardOf<{ id: string; object_key: string }>({ id: isText, object_key: isText });
    const file = new File(['%PDF-1.7'], 'a.pdf', { type: 'application/pdf' });
    const theirs = await api.upload('/scans', isScan, file, { owner: 'theirs' });
    user.conditional_permissions = ['scan:open'];
    await assert.rejects(api.downloadUrl(`/scans/${theirs.id}`), { status: 403 });
    const borrowed = { owner: 'mine', object_key: theirs.object_key, file_name: 'a.pdf' };
    await assert.rejects(api.create('/scans', isScan, borrowed), { field: 'object_key' });
});

test('a read-only table is read from its seed every time, never stored, never written', async () => {
    let rows = [{ id: 'a', code: 'A' }];
    const shipped: IMockResource = {
        type: 'shipped',
        columns: ['code'],
        isReadOnly: true,
        seed: () => Promise.resolve(rows),
    };
    const { all, stored } = server(undefined, [shipped]);
    stored.set('shipped', JSON.stringify([{ id: 'a', code: 'STALE' }]));
    const codes = async (): Promise<unknown[]> =>
        (await all('GET', '/shipped')).rows.map(({ attributes }) => attributes['code']);
    assert.deepEqual(await codes(), ['A']);
    rows = [{ id: 'a', code: 'B' }];
    assert.deepEqual(await codes(), ['B']);
    for (const [method, path] of [
        ['POST', '/shipped'],
        ['PUT', '/shipped/a'],
        ['DELETE', '/shipped/a'],
    ] as const) {
        assert.equal((await all(method, path, { code: 'C' })).status, 403, method);
    }
    assert.deepEqual(await codes(), ['B']);
    assert.equal(stored.get('shipped'), JSON.stringify([{ id: 'a', code: 'STALE' }]));
});

test('a refusal is told as a sentence in both languages', async () => {
    const { api } = server(holding());
    await assert.rejects(
        api.remove('/tasks/a'),
        (error) =>
            error instanceof ApiError &&
            error.status === 403 &&
            error.message === 'You have no permission to do this',
    );
    const thai = { 'You have no permission to do this': 'คุณไม่มีสิทธิ์ทำรายการนี้' };
    assert.equal(
        createTranslator(thai, 'th')('You have no permission to do this'),
        'คุณไม่มีสิทธิ์ทำรายการนี้',
    );
});

const people: IMockResource = {
    type: 'people',
    columns: ['name_th', 'name_en', 'phone', 'note_th', 'note_en', 'owner'],
    required: ['name_th'],
    seed: () =>
        Promise.resolve([
            { id: 'a', name_th: 'ก', name_en: 'A', phone: '081', note_th: 'ข', owner: 'mine' },
            { id: 'b', name_th: 'ค', name_en: 'C', phone: '099', owner: 'theirs' },
        ]),
    permissions: {
        read: ['people:names', 'people:read'],
        create: 'people:create',
        update: 'people:update',
        delete: 'people:delete',
    },
    withheld: { columns: ['phone', 'note_th', 'note_en'], unless: 'people:read' },
};

const WHOLE = ['name', 'phone', 'note', 'owner', 'created_at', 'updated_at'];
const NARROW = ['name', 'owner', 'created_at', 'updated_at'];

const keysOf = ({ rows }: Sent): string[][] =>
    rows.map(({ attributes }) => Object.keys(attributes).sort());

test('a withheld column is not in a list or a row, unless the asker holds the right', async () => {
    const narrow = server(holding('people:names'), [people]).send;
    const whole = server(holding('people:read'), [people]).send;
    for (const path of ['/people', '/people/a', '/people?ignore_limit=true']) {
        for (const keys of keysOf(await narrow('GET', path))) {
            assert.deepEqual(keys, [...NARROW].sort(), path);
        }
        for (const keys of keysOf(await whole('GET', path))) {
            assert.deepEqual(keys, [...WHOLE].sort(), path);
        }
    }
});

test('the answer to a write leaves it out too, and the stored row keeps it', async () => {
    const user = holding('people:names', 'people:create', 'people:update', 'people:delete');
    const { send, all } = server(user, [people]);
    const added = await send('POST', '/people', { name_th: 'ง', phone: '055' });
    const id = added.rows[0]?.id ?? '';
    const changed = await send('PUT', `/people/${id}`, { phone: '066' });
    assert.equal(((await attributesOf(all, `/people/${id}`)) as { phone: string }).phone, '066');
    const removed = await send('DELETE', `/people/${id}`);
    for (const answer of [added, changed, removed]) {
        assert.deepEqual(keysOf(answer), [[...NARROW].sort()]);
    }
});

const PROBES = [
    'filter=phone||$digits||081',
    'filter=phone||$cont||081',
    'filter=phone||$eq||081',
    'filter=phone||$isnull',
    'or=name_th||$cont||ก&or=phone||$digits||081',
    's={"phone":{"$starts":"0"}}',
    'sort=phone',
    'sort=name_th,phone:desc',
    'fields=phone',
    'filter=note.th||$notnull',
];

test('a query that names a withheld column is refused, whatever the column holds', async () => {
    const narrow = server(holding('people:names'), [people]).send;
    const whole = server(holding('people:read'), [people]).send;
    for (const query of PROBES) {
        const refused = await narrow('GET', `/people?${query}`);
        assert.deepEqual([refused.status, refused.code, refused.rows], [400, 400002, []], query);
        assert.equal((await whole('GET', `/people?${query}`)).status, 200, `whole: ${query}`);
    }
    // A right guess and a wrong one are answered alike.
    const probed = async (value: string): Promise<Sent> =>
        narrow('GET', `/people?filter=phone||$eq||${value}`);
    assert.deepEqual(await probed('081'), await probed('000'));
    assert.equal((await narrow('GET', '/people?filter=name_en||$eq||A')).rows.length, 1);
    assert.equal((await narrow('GET', '/people?sort=name.en:desc')).status, 200);
});

test('a right held under a condition gives the column of those rows, and no query', async () => {
    const mine: IMockResource = {
        ...people,
        conditions: { 'people:read': (row) => Promise.resolve(row['owner'] === 'mine') },
    };
    const user: MockSession = {
        permissions: ['people:names'],
        conditional_permissions: ['people:read'],
    };
    const { send } = server(user, [mine]);
    assert.deepEqual(keysOf(await send('GET', '/people')), [[...WHOLE].sort(), [...NARROW].sort()]);
    assert.deepEqual(keysOf(await send('GET', '/people/b')), [[...NARROW].sort()]);
    assert.equal((await send('GET', '/people?filter=phone||$eq||099')).status, 400);
});

test('without access control nothing is withheld, and before sign-in it all is', async () => {
    for (const user of [{}, holding('people:read')]) {
        const [keys] = keysOf(await server(user, [people]).send('GET', '/people/a'));
        assert.deepEqual(keys, [...WHOLE].sort());
    }
    const { all } = server(undefined, [people]);
    assert.deepEqual(keysOf(await all('GET', '/people/a')), [[...WHOLE].sort()]);
    const open: IMockResource = { ...people, permissions: { read: MOCK_ANYONE } };
    const answer = await server(undefined, [open]).send('GET', '/people/a');
    assert.deepEqual(keysOf(answer), [[...NARROW].sort()]);
});
