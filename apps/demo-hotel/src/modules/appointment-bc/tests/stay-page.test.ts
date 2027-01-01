/** What the reservations list reads for what was typed, and the rows it makes of it. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiClient } from '@dekui/desktop-shell';
import { createMockFetch } from '@dekui/desktop-shell/mock';

import type { IGuest } from '../../guest-bc/guests/domain/models/guest.model.ts';
import type { IRoom } from '../../property-bc/rooms/domain/models/room.model.ts';
import { mockResources } from '../mock/index.ts';
import { ReservationRepository } from '../reservations/infrastructure/repositories/reservation.repository.ts';
import type { IStayPageServices } from '../reservations/presenter/interfaces/stay-page-services.interface.ts';
import { readStayPage } from '../reservations/presenter/stay-page.util.ts';

const TODAY = '2027-03-10';

const stay = (id: string, guest_id: string, room_id: string): object => ({
    id,
    guest_id,
    room_id,
    arrival_date: TODAY,
    departure_date: '2027-03-12',
    status: 'BOOKED',
});

const guest = (id: string, name: string): IGuest => ({
    id,
    name: { th: null, en: name },
    phone: '0',
    email: null,
    address: null,
});

const room = (id: string, number: string): IRoom => ({
    id,
    number,
    floor: 1,
    type_code: 'SINGLE',
    type: { th: null, en: 'Single' },
    rate: 1,
    status: 'READY',
});

const GUESTS = [guest('g1', 'Hana Sato'), guest('g2', 'Chen Wei'), guest('g3', 'Nobody Yet')];
const ROOMS = [room('r1', '101'), room('r2', '205')];

function services(named: IGuest[], total = named.length): IStayPageServices {
    const saved = new Map<string, string>();
    const storage = {
        getItem: (key: string): string | null => saved.get(key) ?? null,
        setItem: (key: string, value: string): void => {
            saved.set(key, value);
        },
    };
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> =>
            Promise.resolve(
                resource.type === 'reservations'
                    ? [stay('s1', 'g1', 'r1'), stay('s2', 'g2', 'r2')]
                    : [],
            ),
    }));
    const fetch = createMockFetch({ resources, storage, prefix: '', basePath: '/api' });
    const pagination = { page: 1, page_size: 100, total, total_records: total, total_pages: 1 };
    return {
        reservations: new ReservationRepository({ api: new ApiClient({ baseUrl: '/api', fetch }) }),
        guests: {
            findByName: () => Promise.resolve({ rows: named, pagination }),
            findNamesByIds: (ids) => Promise.resolve(GUESTS.filter(({ id }) => ids.includes(id))),
        },
        rooms: { findAll: () => Promise.resolve(ROOMS) },
    };
}

const query = { page: 1, limit: 20, sort: undefined, search: '' };
const scope = { view: 'all', today: TODAY } as const;

test('a row names its guest and its room, and only the guests shown are read', async () => {
    const found = await readStayPage(query, scope, services([]));
    assert.deepEqual(
        found.rows.map((row) => [row.guest, row.room, row.nights]),
        [
            ['Hana Sato', '101', 2],
            ['Chen Wei', '205', 2],
        ],
    );
    assert.deepEqual([...found.data.guests.keys()], ['g1', 'g2']);
    assert.equal(found.pagination.total, 2);
    assert.equal(found.isCut, false);
});

test('a typed word is looked up among the guests and the room numbers', async () => {
    const rowsFor = async (search: string, named: IGuest[]): Promise<string[]> =>
        (await readStayPage({ ...query, search }, scope, services(named))).rows.map(({ id }) => id);
    assert.deepEqual(await rowsFor('hana', GUESTS.slice(0, 1)), ['s1']);
    assert.deepEqual(await rowsFor('205', []), ['s2']);
    assert.deepEqual(await rowsFor('zzz', []), []);
});

test('the guest a page is narrowed to is read even with no stay, for its title', async () => {
    const found = await readStayPage(query, { ...scope, guest: 'g3' }, services([]));
    assert.deepEqual(found.rows, []);
    assert.equal(found.data.guests.get('g3')?.name.en, 'Nobody Yet');
});

test('a word that names more guests than were searched is told', async () => {
    const search = { ...query, search: 'a' };
    const found = await readStayPage(search, scope, services(GUESTS.slice(0, 2), 101));
    assert.equal(found.isCut, true);
});
