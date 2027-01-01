import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiClient, ApiError } from '@dekui/desktop-shell';
import { createMockFetch } from '@dekui/desktop-shell/mock';

import { toGuestDraft, toGuestForm } from '../guests/domain/usecases/guest-form.usecase.ts';
import { toGuestWriteDTO } from '../guests/infrastructure/guest.mapper.ts';
import { GuestRepository } from '../guests/infrastructure/repositories/guest.repository.ts';
import { mockResources } from '../mock/index.ts';

const memory = (): Pick<Storage, 'getItem' | 'setItem'> => {
    const map = new Map<string, string>();
    return {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value): void => {
            map.set(key, value);
        },
    };
};

/** The repository on the application's own tables, started with these rows. */
function service(rows: object[] = []): GuestRepository {
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve(rows),
    }));
    const fetch = createMockFetch({ resources, storage: memory(), prefix: '', basePath: '/api' });
    return new GuestRepository({ api: new ApiClient({ baseUrl: '/api', fetch }) });
}

test('typed text is trimmed, and an optional field left empty is null', () => {
    assert.deepEqual(toGuestDraft({ name_th: ' ก ', name_en: '  ', phone: ' 1 ' }), {
        name: { th: 'ก', en: null },
        phone: '1',
        email: null,
        address: null,
    });
});

test('a guest is sent with a column for each language, and the form shows it as it was typed', () => {
    const typed = { name_th: 'ก', name_en: 'A', phone: '1', email: null, address: 'x' };
    const draft = toGuestDraft(typed);
    assert.deepEqual(toGuestWriteDTO(draft), typed);
    assert.deepEqual(toGuestForm({ id: 'g1', ...draft }), typed);
});

test('a guest is added, changed and removed, the name coming back in both languages', async () => {
    const guests = service();
    const added = await guests.save(toGuestDraft({ name_th: 'ก', phone: '1' }));
    assert.deepEqual(added.name, { th: 'ก', en: null });
    await guests.save(toGuestDraft({ name_th: 'ก', name_en: 'A', phone: '1' }), added.id);
    assert.deepEqual(
        (await guests.findAll()).map((row) => row.name),
        [{ th: 'ก', en: 'A' }],
    );
    await guests.remove(added.id);
    assert.deepEqual(await guests.findAll(), []);
});

test('a guest without a phone number is refused', async () => {
    await assert.rejects(
        service().save(toGuestDraft({ name_th: 'ก' })),
        (error) => error instanceof ApiError && error.field === 'phone' && error.code === 400001,
    );
});

const row = (id: string, name_th: string, name_en: string | null, phone: string): object => ({
    id,
    name_th,
    name_en,
    phone,
    email: name_en === null ? null : `${id}@example.com`,
    address: null,
});

test('the guests of some ids are those, however many are asked for', async () => {
    const guests = service(
        Array.from({ length: 250 }, (_, i) => row(`g${i}`, `แขก ${i}`, `Guest ${i}`, `${i}`)),
    );
    const all = await guests.findAll();
    const wanted = new Set(all.filter((_, i) => i % 2 === 0).map(({ id }) => id));
    const found = await guests.findByIds([...wanted, ...wanted, 'gone']);
    assert.deepEqual(
        found,
        all.filter(({ id }) => wanted.has(id)),
    );
    assert.deepEqual(await guests.findByIds([]), []);
    assert.deepEqual(await guests.findByIds(['g1,g2']), []);
});

const PEOPLE = [
    row('hana', 'ฮานะ ซาโตะ', 'Hana Sato', '088-901-2308'),
    row('wei', 'เฉิน เหว่ย', 'Chen Wei', '083 456 7803'),
    row('mai', 'ใหม่', null, '083-000-1111'),
    ...Array.from({ length: 12 }, (_, i) => row(`x${i}`, 'ซ้ำ', 'Same Name', `09${i}`)),
];

test('a read of names asks for no more, and finds the same guests', async () => {
    const guests = service(
        Array.from({ length: 101 }, (_, i) => row(`g${i}`, 'ซ้ำ', 'Same', `${i}`)),
    );
    const ids = [...(await guests.findAll()).map(({ id }) => id), 'gone'];
    const named = await guests.findNamesByIds(ids);
    assert.equal(named.length, 101);
    for (const found of [named[0], (await guests.findByName('same')).rows[0]]) {
        assert.deepEqual(Object.keys(found ?? {}).sort(), ['id', 'name']);
    }
    assert.deepEqual(await guests.findNamesByIds([]), []);
});

test('a guest is found by name in either language, e-mail or the digits of a phone number', async () => {
    const guests = service(PEOPLE);
    const all = (await guests.findAll()).map(({ id }) => id);
    const cases: [string, string[]][] = [
        ['', all],
        [' hana ', ['hana']],
        ['SATO', ['hana']],
        ['เหว่ย', ['wei']],
        ['wei@', ['wei']],
        ['0834567', ['wei']],
        ['083', ['wei', 'mai']],
        ['+ ()', []],
        ['same name', all.slice(3)],
        ['ใหม่', ['mai']],
        ['null', []],
        ['nobody', []],
        ['hana||x', []],
    ];
    for (const [keyword, expected] of cases) {
        const found = await guests.search(keyword, 100);
        assert.deepEqual(
            found.map(({ id }) => id),
            expected,
            keyword,
        );
    }
    assert.equal((await guests.search('same', 8)).length, 8);
});

test('a list page is one page of what the search finds, in the order asked for', async () => {
    const guests = service(PEOPLE);
    const { rows, pagination } = await guests.findListPage({
        page: 2,
        limit: 5,
        sort: 'email:desc',
        search: 'same',
    });
    assert.equal(pagination.total, 12);
    const emails = Array.from({ length: 12 }, (_, i) => `x${i}@example.com`);
    emails.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    assert.deepEqual(
        rows.map(({ email }) => email),
        emails.slice(5, 10),
    );
});

test('the guests named so, for a list of another table that searches by their ids', async () => {
    const guests = service(PEOPLE);
    const named = async (keyword: string): Promise<string[]> =>
        (await guests.findByName(keyword)).rows.map(({ id }) => id);
    assert.deepEqual(await named('hana'), ['hana']);
    assert.deepEqual(await named('เฉิน'), ['wei']);
    // By name alone: an e-mail or a phone number names nobody.
    assert.deepEqual(await named('@example'), []);
    assert.deepEqual(await named('083'), []);
    const many = service(Array.from({ length: 101 }, (_, i) => row(`g${i}`, 'ซ้ำ', 'Same', `${i}`)));
    const first = await many.findByName('same');
    assert.deepEqual([first.rows.length, first.pagination.total], [100, 101]);
});

test('what a list reads of the guests is given up with the list', async () => {
    const guests = service(PEOPLE);
    const gone = { signal: AbortSignal.abort() };
    const isGivenUp = (error: unknown): boolean => error instanceof ApiError && error.isAborted;
    const query = { page: 1, limit: 5, sort: undefined, search: '' };
    await assert.rejects(guests.findListPage(query, gone), isGivenUp);
    await assert.rejects(guests.findByName('hana', gone), isGivenUp);
    await assert.rejects(guests.findNamesByIds(['hana'], gone), isGivenUp);
});

test('what a search over every module reads of the guests is given up with the search', async () => {
    const guests = service(PEOPLE);
    const gone = { signal: AbortSignal.abort() };
    await assert.rejects(
        guests.search('hana', 8, gone),
        (error) => error instanceof ApiError && error.isAborted,
    );
});
