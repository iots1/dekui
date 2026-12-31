/** What the mock finds in the browser's storage: broken text, and tables of another version. */
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import { ApiClient } from '../src/api/api-client.service.ts';
import type { IMockResource } from '../src/mock/interfaces/mock-resource.interface.ts';
import { createMockFetch } from '../src/mock/mock-server.service.ts';
import type { MockStorage } from '../src/mock/types/mock-storage.type.ts';
import { guardOf, isText } from '../src/utils/guard.util.ts';
import type { Guard } from '../src/utils/types/guard.type.ts';

const isRoom: Guard<{ id: string; code: string }> = guardOf<{ id: string; code: string }>({
    id: isText,
    code: isText,
});

const GOOD = JSON.stringify([{ id: '1', code: 'KEPT' }]);

const BROKEN = ['{broken', '{}', 'null', '[null]', '[{"id":1}]', '[{"id":"1"},[]]'];

function memory(entries: Record<string, string> = {}): {
    storage: MockStorage;
    map: Map<string, string>;
} {
    const map = new Map(Object.entries(entries));
    const storage: MockStorage = {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value): void => {
            map.set(key, value);
        },
        removeItem: (key): void => {
            map.delete(key);
        },
        // By position, as Storage is: what stands behind a removed entry moves up.
        key: (index) => [...map.keys()][index] ?? null,
        get length(): number {
            return map.size;
        },
    };
    return { storage, map };
}

/** Holds `limit` characters of keys and values, as a browser's quota does. */
function limited(storage: MockStorage, map: Map<string, string>, limit: number): MockStorage {
    return {
        ...storage,
        setItem: (key, value): void => {
            const kept = [...map].filter(([other]) => other !== key);
            const size = [...kept, [key, value]].join('').replaceAll(',', '').length;
            if (size > limit) throw new Error('QuotaExceededError');
            storage.setItem(key, value);
        },
    };
}

/** A mock with one table, and how often its seed was asked for. */
function server(
    storage: MockStorage,
    version?: number,
    seed: () => Promise<unknown> = () => Promise.resolve([{ code: 'SEED' }]),
): { codes: () => Promise<string[]>; seeds: () => number } {
    let seeds = 0;
    const rooms: IMockResource = {
        type: 'rooms',
        columns: ['code'],
        seed: () => {
            seeds += 1;
            return seed();
        },
    };
    const fetch = createMockFetch({
        resources: [rooms],
        storage,
        prefix: 'app.mock.',
        basePath: '/api',
        ...(version === undefined ? {} : { version }),
    });
    const api = new ApiClient({ baseUrl: '/api', fetch });
    return {
        codes: async (): Promise<string[]> =>
            (await api.findAll('/rooms', isRoom)).map((room) => room.code),
        seeds: () => seeds,
    };
}

const quiet = (t: TestContext): (() => number) => {
    const error = t.mock.method(console, 'error', () => undefined);
    return () => error.mock.callCount();
};

for (const text of BROKEN) {
    test(`a stored table of ${text} is copied aside and seeded again`, async (t) => {
        const errors = quiet(t);
        const { storage, map } = memory({ 'app.mock.rooms': text });
        const mock = server(storage);

        assert.deepEqual(await mock.codes(), ['SEED']);
        assert.equal(map.get('app.mock.rooms.broken'), text);
        assert.equal(errors(), 1);

        // What was written is read back from here on.
        assert.deepEqual(await mock.codes(), ['SEED']);
        assert.equal(mock.seeds(), 1);
        assert.equal(errors(), 1);
    });
}

test('a broken table is seeded again when no copy can be stored', async (t) => {
    const errors = quiet(t);
    const { storage, map } = memory({ 'app.mock.rooms': '{broken' });
    const full: MockStorage = {
        ...storage,
        setItem: (key, value): void => {
            if (key.endsWith('.broken')) throw new Error('QuotaExceededError');
            storage.setItem(key, value);
        },
    };

    assert.deepEqual(await server(full).codes(), ['SEED']);
    assert.match(map.get('app.mock.rooms') ?? '', /"code":"SEED"/);
    assert.equal(errors(), 1);
});

// A seeded table takes some 170 characters with its key.
for (const { name, text, limit, copy } of [
    {
        name: 'a long broken text is kept when it fits beside the seed, not beside itself',
        text: `{broken${'x'.repeat(1000)}`,
        limit: 1400,
        copy: true,
    },
    {
        name: 'the seed is stored where its copy no longer fits',
        text: '{',
        limit: 180,
        copy: false,
    },
]) {
    test(name, async (t) => {
        const errors = quiet(t);
        const { storage, map } = memory({ 'app.mock.rooms': text });

        assert.deepEqual(await server(limited(storage, map, limit)).codes(), ['SEED']);
        assert.match(map.get('app.mock.rooms') ?? '', /"code":"SEED"/);
        assert.equal(map.get('app.mock.rooms.broken'), copy ? text : undefined);
        assert.equal(errors(), 1);
    });
}

test('a broken table stays in its place while its seed cannot be read', async (t) => {
    quiet(t);
    const { storage, map } = memory({ 'app.mock.rooms': '{broken' });
    const mock = server(storage, undefined, () => Promise.reject(new Error('offline')));

    await assert.rejects(mock.codes(), { name: 'ApiError' });
    assert.deepEqual([...map], [['app.mock.rooms', '{broken']]);
});

test('two requests at once seed a broken table once, and copy the broken text', async (t) => {
    const errors = quiet(t);
    const { storage, map } = memory({ 'app.mock.rooms': '{broken' });
    const mock = server(storage);

    assert.deepEqual(await Promise.all([mock.codes(), mock.codes()]), [['SEED'], ['SEED']]);
    assert.equal(mock.seeds(), 1);
    assert.equal(map.get('app.mock.rooms.broken'), '{broken');
    assert.equal(errors(), 1);
});

test('a good table is left as it is', async (t) => {
    const errors = quiet(t);
    const { storage, map } = memory({ 'app.mock.v1.rooms': GOOD });

    assert.deepEqual(await server(storage, 1).codes(), ['KEPT']);
    assert.deepEqual([...map], [['app.mock.v1.rooms', GOOD]]);
    assert.equal(errors(), 0);
});

const STORED = {
    'app.mock.rooms': GOOD,
    'app.mock.rooms.broken': '{',
    'app.mock.v1.rooms': GOOD,
    'app.mock.v1.rooms.broken': '{',
    'app.mock.v10.rooms': GOOD,
    'app.mock.v10.rooms.broken': '{',
    'app.mock.v2.rooms': GOOD,
    'app.theme': 'dark',
    'other.mock.rooms': GOOD,
};

for (const { version, left } of [
    { version: 1, left: ['app.mock.v1.rooms', 'app.mock.v1.rooms.broken'] },
    { version: 10, left: ['app.mock.v10.rooms', 'app.mock.v10.rooms.broken'] },
]) {
    test(`version ${version} removes the tables of every other version and of none`, () => {
        const { storage, map } = memory(STORED);
        server(storage, version);
        assert.deepEqual([...map.keys()], [...left, 'app.theme', 'other.mock.rooms']);
    });
}

test('a table of a version is seeded under its number', async () => {
    const { storage, map } = memory({ 'app.mock.rooms': GOOD });

    assert.deepEqual(await server(storage, 2).codes(), ['SEED']);
    assert.deepEqual([...map.keys()], ['app.mock.v2.rooms']);
});

test('without a version nothing is removed', async () => {
    const { storage, map } = memory({ ...STORED });

    assert.deepEqual(await server(storage).codes(), ['KEPT']);
    assert.deepEqual([...map.keys()], Object.keys(STORED));
});

test('a storage that throws while old tables are removed does not stop the mock', async (t) => {
    const errors = quiet(t);
    const { storage } = memory({ 'app.mock.rooms': GOOD });
    const locked: MockStorage = {
        ...storage,
        length: 1,
        removeItem: (): void => {
            throw new Error('SecurityError');
        },
    };

    assert.deepEqual(await server(locked, 1).codes(), ['SEED']);
    assert.equal(errors(), 1);
});
