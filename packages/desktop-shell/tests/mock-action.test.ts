/** A named action of the mock: what it writes is stored as one, or not at all. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiClient } from '../src/api/api-client.service.ts';
import { isErrorBody, isResource, successBodyOf } from '../src/api/envelope.util.ts';
import { refusalIn } from '../src/api/refusal.util.ts';
import type { IMockAction } from '../src/mock/interfaces/mock-action.interface.ts';
import type { IMockResource } from '../src/mock/interfaces/mock-resource.interface.ts';
import { createMockFetch } from '../src/mock/mock-server.service.ts';
import type { MockSession } from '../src/mock/types/mock-session.type.ts';
import { guardOf, isNumber, isText, keyOf, nullOr } from '../src/utils/guard.util.ts';
import type { Guard } from '../src/utils/types/guard.type.ts';

interface Door {
    id: string;
    status: string;
    note: string | null;
}

interface Key {
    id: string;
    door_id: string;
}

const isDoor: Guard<Door> = guardOf<Door>({ id: isText, status: isText, note: nullOr(isText) });
const isKey: Guard<Key> = guardOf<Key>({ id: isText, door_id: isText });
const isOpenedBy: Guard<{ by: number }> = guardOf<{ by: number }>({ by: isNumber });
const isTaken: Guard<{ code: 'DOOR_OPEN'; door: string }> = guardOf({
    code: keyOf({ DOOR_OPEN: true }),
    door: isText,
});

/** Opens a door and hands out its key: two tables written. */
const open: IMockAction = {
    permission: 'door:open',
    run: async ({ id, bodyAs }, tables) => {
        bodyAs(isOpenedBy);
        const door = await tables.findOne('doors', id, isDoor);
        if (door.status !== 'SHUT') {
            const refusal = { code: 'DOOR_OPEN', door: id };
            return refusal;
        }
        await tables.update('doors', id, { status: 'OPEN' });
        await tables.create('keys', { door_id: id });
        // It reads what it has written.
        const keys = await tables.findAll('keys', isKey);
        assert.equal(keys.filter(({ door_id }) => door_id === id).length, 1);
        return null;
    },
};

/** Writes, and then stops as the name says. */
const stopping = (stop: () => ReturnType<IMockAction['run']>): IMockAction => ({
    permission: 'door:open',
    run: async ({ id }, tables): ReturnType<IMockAction['run']> => {
        await tables.update('doors', id, { status: 'OPEN' });
        await tables.create('keys', { door_id: id });
        return stop();
    },
});

const DOORS: IMockResource = {
    type: 'doors',
    columns: ['status', 'note'],
    required: ['status'],
    seed: () =>
        Promise.resolve([
            { id: 'a', status: 'SHUT', note: 'mine' },
            { id: 'b', status: 'SHUT', note: 'theirs' },
        ]),
    permissions: { read: 'door:read', update: 'door:paint' },
    conditions: { 'door:open': (row) => Promise.resolve(row['note'] === 'mine') },
    withheld: { columns: ['note'], unless: 'door:audit' },
    actions: {
        open,
        unnamed: { run: open.run },
        refused: stopping(() => Promise.resolve({ code: 'DOOR_OPEN', door: 'a' })),
        broken: stopping(() => Promise.reject(new Error('The server stopped halfway'))),
        emptied: {
            permission: 'door:open',
            run: async ({ id }, tables) => {
                await tables.create('keys', { door_id: id });
                await tables.update('doors', id, { status: '' });
                return null;
            },
        },
        careful: { ...open, shouldPermitEachWrite: true },
        drop: {
            permission: 'door:open',
            run: async ({ id }, tables) => {
                await tables.remove('doors', id);
                return null;
            },
        },
    },
};

const KEYS: IMockResource = {
    type: 'keys',
    columns: ['door_id'],
    permissions: { read: 'door:read', create: 'key:cut' },
};

const EVERY: MockSession = { permissions: ['door:read', 'door:open', 'door:audit'] };

interface Server {
    api: ApiClient;
    /** Asks for an action, and says the status and the first error. */
    send: (path: string, body?: unknown) => Promise<[number, string | undefined]>;
    /** The rows as they are stored. */
    rows: (type: string) => Promise<Record<string, unknown>[]>;
    /** The next time that table is stored, the storage refuses. */
    failOn: (type: string) => void;
}

function server(user: MockSession | undefined = EVERY): Server {
    const stored = new Map<string, string>();
    let failing: string | null = null;
    const storage = {
        getItem: (key: string): string | null => stored.get(key) ?? null,
        setItem: (key: string, value: string): void => {
            if (key === failing) {
                failing = null;
                throw new Error('The storage is full');
            }
            stored.set(key, value);
        },
    };
    const options = { resources: [DOORS, KEYS], storage, prefix: '', basePath: '/api' };
    const fetch = createMockFetch({ ...options, session: () => user });
    const unasked = createMockFetch(options);
    const isAnswer = successBodyOf(
        (data: unknown) => Array.isArray(data) && data.every(isResource),
    );
    return {
        api: new ApiClient({ baseUrl: '/api', fetch }),
        send: async (path, body = { by: 1 }): Promise<[number, string | undefined]> => {
            const response = await fetch(`/api${path}`, {
                method: 'POST',
                body: JSON.stringify(body),
            });
            const answer: unknown = await response.json();
            return [response.status, isErrorBody(answer) ? answer.errors[0]?.code : undefined];
        },
        rows: async (type): Promise<Record<string, unknown>[]> => {
            const response = await unasked(`/api/${type}?ignore_limit=true`, {});
            const answer: unknown = await response.json();
            assert.ok(isAnswer(answer));
            return answer.data.map((row) => (isResource(row) ? row.attributes : {}));
        },
        failOn: (type): void => {
            failing = type;
        },
    };
}

const untouched = async ({ rows }: Server, label: string): Promise<void> => {
    const doors = await rows('doors');
    assert.deepEqual(
        doors.map(({ status }) => status),
        ['SHUT', 'SHUT'],
        label,
    );
    assert.deepEqual(await rows('keys'), [], label);
};

test('an action stores every write and answers the row it was asked of, as it is after', async () => {
    const hotel = server();
    const door = await hotel.api.act('/doors/a/open', isDoor, { by: 1 });
    assert.deepEqual([door.id, door.status, door.note], ['a', 'OPEN', 'mine']);
    assert.equal((await hotel.rows('keys')).length, 1);
});

test('what the asker is not given of a row is not in the answer of an action', async () => {
    const hotel = server({ permissions: ['door:open'] });
    const isAnything = (value: unknown): value is object => typeof value === 'object';
    const door = await hotel.api.act('/doors/a/open', isAnything, { by: 1 });
    assert.ok(!('note' in door));
});

test('a refusal is the envelope with a code and what its words need, and stores nothing', async () => {
    const hotel = server();
    const error: unknown = await hotel.api.act('/doors/a/refused', isDoor).then(
        () => null,
        (caught: unknown) => caught,
    );
    assert.ok(error instanceof Error && 'status' in error && 'code' in error);
    assert.deepEqual([error.status, error.code], [409, 409001]);
    assert.deepEqual(refusalIn(error, isTaken), { code: 'DOOR_OPEN', door: 'a' });
    // A refusal of another shape, and a failure that is no refusal, are not taken for it.
    assert.equal(
        refusalIn(error, guardOf<{ code: string; floor: string }>({ code: isText, floor: isText })),
        null,
    );
    assert.equal(refusalIn(new Error('The server is away'), isTaken), null);
    await untouched(hotel, 'refused');
});

test('a handler that stops halfway leaves every table as it was', async (context) => {
    context.mock.method(console, 'error', () => undefined);
    const hotel = server();
    assert.deepEqual(await hotel.send('/doors/a/broken'), [500, 'INTERNAL_SERVER_ERROR']);
    await untouched(hotel, 'a throw');
    // A write that the table does not take undoes those before it.
    assert.deepEqual(await hotel.send('/doors/a/emptied'), [400, 'VALIDATION_ERROR']);
    await untouched(hotel, 'an empty required column');
});

test('a table that cannot be stored puts back those stored before it', async (context) => {
    context.mock.method(console, 'error', () => undefined);
    const hotel = server();
    await untouched(hotel, 'seeded');
    hotel.failOn('keys');
    assert.deepEqual(await hotel.send('/doors/a/open'), [500, 'INTERNAL_SERVER_ERROR']);
    await untouched(hotel, 'the second table');
});

test('of two who ask at once, the second finds the state that the first left', async () => {
    const hotel = server();
    const answers = await Promise.all([hotel.send('/doors/a/open'), hotel.send('/doors/a/open')]);
    assert.deepEqual(answers, [
        [200, undefined],
        [409, 'DOOR_OPEN'],
    ]);
    assert.equal((await hotel.rows('keys')).length, 1);
});

test('an action is refused to who lacks its permission, and closed when it names none', async () => {
    const refused = server({ permissions: ['door:read', 'door:paint'] });
    assert.deepEqual(await refused.send('/doors/a/open'), [403, 'FORBIDDEN']);
    await untouched(refused, 'no permission');
    const nobody = createMockFetch({
        resources: [DOORS, KEYS],
        storage: { getItem: () => null, setItem: () => undefined },
        prefix: '',
        basePath: '/api',
        session: () => undefined,
    });
    // To nobody the answer is that nobody is signed in, before what a user may do is weighed.
    assert.equal((await nobody('/api/doors/a/open', { method: 'POST', body: '{}' })).status, 401);
    assert.deepEqual(await server().send('/doors/a/unnamed'), [403, 'FORBIDDEN']);
    // Without access control, as for every other request, everything is let through.
    assert.deepEqual(await server({}).send('/doors/a/unnamed'), [200, undefined]);
});

test('a permission held under a condition counts for the rows the condition allows', async () => {
    const hotel = server({ permissions: [], conditional_permissions: ['door:open'] });
    assert.deepEqual(await hotel.send('/doors/b/open'), [403, 'FORBIDDEN']);
    assert.deepEqual(await hotel.send('/doors/a/open'), [200, undefined]);
});

test('an action that asks each write of its table is refused a write the asker may not make', async () => {
    const hotel = server({ permissions: ['door:open', 'door:paint'] });
    assert.deepEqual(await hotel.send('/doors/a/careful'), [403, 'FORBIDDEN']);
    await untouched(hotel, 'the second write');
    const cutter = server({ permissions: ['door:open', 'door:paint', 'key:cut'] });
    assert.deepEqual(await cutter.send('/doors/a/careful'), [200, undefined]);
});

test('a name that is no action, a row that is not there and a wrong body are told', async () => {
    const hotel = server();
    for (const path of ['/doors/a/shut', '/doors/a/constructor', '/doors/a/open/twice']) {
        assert.deepEqual(await hotel.send(path), [404, 'NOT_FOUND'], path);
    }
    assert.deepEqual(await hotel.send('/doors/none/open'), [404, 'NOT_FOUND']);
    assert.deepEqual(await hotel.send('/keys/a/open'), [404, 'NOT_FOUND']);
    assert.deepEqual(await hotel.send('/doors/a/open', { by: 'one' }), [400, 'BAD_REQUEST']);
    await untouched(hotel, 'nothing asked');
});

test('a row that an action removes is answered as a delete answers it', async () => {
    const hotel = server();
    assert.equal((await hotel.api.act('/doors/a/drop', isDoor)).id, 'a');
    assert.equal((await hotel.rows('doors')).length, 1);
    assert.deepEqual(await hotel.send('/doors/a/drop'), [404, 'NOT_FOUND']);
});
