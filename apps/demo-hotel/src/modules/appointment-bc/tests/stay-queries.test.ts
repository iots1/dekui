/** Each narrowed read answers what filtering every stay in memory answered. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, ApiClient } from '@dekui/desktop-shell';
import { createMockFetch } from '@dekui/desktop-shell/mock';

import { mockResources } from '../mock/index.ts';
import type { IStayListQuery } from '../reservations/domain/interfaces/stay-list-query.interface.ts';
import type { IReservation } from '../reservations/domain/models/reservation.model.ts';
import {
    holdsRoom,
    isRoomFree,
    staysOf,
} from '../reservations/domain/usecases/occupancy.usecase.ts';
import { ReservationRepository } from '../reservations/infrastructure/repositories/reservation.repository.ts';

const TODAY = '2027-03-10';
const ROOMS = ['r1', 'r2', 'r3', 'r4'];

const stay = (
    id: string,
    room_id: string,
    guest_id: string,
    arrival: number,
    departure: number,
    status: IReservation['status'],
): IReservation => ({
    id,
    room_id,
    guest_id,
    arrival_date: addDays(TODAY, arrival),
    departure_date: addDays(TODAY, departure),
    status,
});

/** Days are counted from today. */
const STAYS = [
    stay('arriving', 'r1', 'g1', 0, 1, 'BOOKED'),
    stay('tomorrow', 'r1', 'g2', 1, 3, 'BOOKED'),
    stay('last-night', 'r2', 'g1', -2, 1, 'BOOKED'),
    stay('ended-today', 'r2', 'g2', -2, 0, 'BOOKED'),
    stay('cancelled', 'r1', 'g1', 0, 2, 'CANCELLED'),
    stay('overdue', 'r3', 'g2', -5, -1, 'CHECKED_IN'),
    stay('left', 'r3', 'g1', -9, 0, 'CHECKED_OUT'),
    stay('staying', 'r4', 'g3', -1, 4, 'CHECKED_IN'),
];

function service(): ReservationRepository {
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
            Promise.resolve(resource.type === 'reservations' ? STAYS : []),
    }));
    const fetch = createMockFetch({ resources, storage, prefix: '', basePath: '/api' });
    return new ReservationRepository({ api: new ApiClient({ baseUrl: '/api', fetch }) });
}

const ids = (stays: IReservation[]): string[] => stays.map(({ id }) => id);

/** The list page as it is first asked: every stay, nothing typed. */
const WHOLE_LIST: IStayListQuery = {
    page: 1,
    limit: 100,
    sort: undefined,
    view: 'all',
    today: TODAY,
    match: null,
};

/** By arrival, ties left as the server holds them. */
const byArrival = (stays: IReservation[]): IReservation[] =>
    [...stays].sort((a, b) => a.arrival_date.localeCompare(b.arrival_date));

test('the stays of one guest or one room are all of them, whatever their status', async () => {
    const reservations = service();
    const all = await reservations.findAll();
    for (const guest of ['g1', 'g2', 'g3', 'nobody']) {
        assert.deepEqual(
            await reservations.findOfGuest(guest),
            all.filter(({ guest_id }) => guest_id === guest),
        );
    }
    for (const room of [...ROOMS, 'none']) {
        const { rows } = await reservations.findListPageOfRoom(room, WHOLE_LIST);
        assert.deepEqual(rows, byArrival(all.filter(({ room_id }) => room_id === room)));
    }
});

test('an id that was typed into the address cannot widen the question', async () => {
    const reservations = service();
    assert.deepEqual(await reservations.findOfGuest('g1,g2'), []);
    assert.deepEqual((await reservations.findListPageOfRoom('r1||$ne||r9', WHOLE_LIST)).rows, []);
    assert.deepEqual((await reservations.findListPageOfGuest('g1,g2', WHOLE_LIST)).rows, []);
    assert.equal(await reservations.findById('arriving,tomorrow'), undefined);
});

test('a stay is found by its id, and a missing one is undefined', async () => {
    const reservations = service();
    assert.equal((await reservations.findById('overdue'))?.room_id, 'r3');
    assert.equal(await reservations.findById('gone'), undefined);
});

test('the stays that keep a room are the booked and the checked-in ones', async () => {
    const reservations = service();
    const all = await reservations.findAll();
    assert.deepEqual(await reservations.findHolding(), all.filter(holdsRoom));
    assert.deepEqual(ids(await reservations.findHoldingRoom('r1')), ['arriving', 'tomorrow']);
    assert.deepEqual(ids(await reservations.findHoldingRoom('r3')), ['overdue']);
});

test('a room is as free by its holding stays as by every stay, on any nights', async () => {
    const reservations = service();
    const all = await reservations.findAll();
    const holding = await reservations.findHolding();
    const days = Array.from({ length: 17 }, (_, i) => addDays(TODAY, i - 11));
    for (const room of ROOMS) {
        const own = await reservations.findHoldingRoom(room);
        for (const arrival of days) {
            for (const departure of days.filter((day) => day > arrival)) {
                const expected = isRoomFree(all, room, arrival, departure);
                assert.equal(isRoomFree(own, room, arrival, departure), expected);
                assert.equal(isRoomFree(holding, room, arrival, departure), expected);
            }
        }
    }
});

test('who is in includes a guest past the departure day', async () => {
    const reservations = service();
    const all = await reservations.findAll();
    const inHouse = await reservations.findInHouse();
    assert.deepEqual(inHouse, staysOf(all, 'in-house', TODAY));
    assert.deepEqual(staysOf(inHouse, 'departures', TODAY), staysOf(all, 'departures', TODAY));
});

test('who is due tonight runs from the first night of a stay to its last', async () => {
    const reservations = service();
    const all = await reservations.findAll();
    const due = await reservations.findDue(TODAY);
    assert.deepEqual(
        due,
        all.filter(
            (one) =>
                one.status === 'BOOKED' && one.arrival_date <= TODAY && one.departure_date > TODAY,
        ),
    );
    assert.deepEqual(ids(due), ['arriving', 'last-night']);
});

test('the arrivals are the first of them, with how many there are in all', async () => {
    const reservations = service();
    const expected = staysOf(await reservations.findAll(), 'arrivals', TODAY);
    const { rows, pagination } = await reservations.findArrivals(TODAY, 2);
    assert.deepEqual(rows, expected.slice(0, 2));
    assert.equal(pagination.total, expected.length);
    assert.deepEqual((await reservations.findArrivals(TODAY, 8)).rows, expected);
});

test('each view of the list is what `staysOf` keeps of every stay, by arrival', async () => {
    const reservations = service();
    const all = await reservations.findAll();
    for (const view of ['arrivals', 'in-house', 'departures', 'all'] as const) {
        const { rows, pagination } = await reservations.findListPage({ ...WHOLE_LIST, view });
        assert.deepEqual(rows, byArrival(staysOf(all, view, TODAY)), view);
        assert.equal(pagination.total, rows.length, view);
    }
});

test('a page of the list is cut by the server, after it has ordered the stays', async () => {
    const reservations = service();
    const all = await reservations.findAll();
    const { rows, pagination } = await reservations.findListPage({
        ...WHOLE_LIST,
        page: 2,
        limit: 3,
        sort: 'departure_date:desc',
    });
    const ordered = byArrival(all).sort((a, b) => b.departure_date.localeCompare(a.departure_date));
    assert.deepEqual(rows, ordered.slice(3, 6));
    assert.equal(pagination.total, all.length);
});

test('a typed word finds the stays of the guests or the rooms it named, within the view', async () => {
    const reservations = service();
    const found = async (query: Partial<IStayListQuery>): Promise<string[]> =>
        ids((await reservations.findListPage({ ...WHOLE_LIST, ...query })).rows);
    const match = { guestIds: ['g3'], roomIds: ['r2'] };
    assert.deepEqual(await found({ match }), ['last-night', 'ended-today', 'staying']);
    assert.deepEqual(await found({ match, view: 'in-house' }), ['staying']);
    const { rows } = await reservations.findListPageOfGuest('g1', { ...WHOLE_LIST, match });
    assert.deepEqual(ids(rows), ['last-night']);
    // A word that names nobody and no room finds nothing, not everything.
    assert.deepEqual(await found({ match: { guestIds: [], roomIds: [] } }), []);
});
