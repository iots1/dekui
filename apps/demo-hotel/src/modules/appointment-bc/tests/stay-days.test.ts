/** The room calendar reads the stays of the days on screen, and checks a move against the server. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, ApiClient } from '@dekui/desktop-shell';
import { createMockFetch } from '@dekui/desktop-shell/mock';

import type { IRoom } from '../../property-bc/rooms/domain/models/room.model.ts';
import { mockResources } from '../mock/index.ts';
import type { IReservation } from '../reservations/domain/models/reservation.model.ts';
import { ReservationRepository } from '../reservations/infrastructure/repositories/reservation.repository.ts';
import { checkMove } from '../reservations/presenter/stay-move.util.ts';
import { readStayWindow } from '../reservations/presenter/stay-window.util.ts';

const TODAY = '2027-03-10';

const stay = (
    id: string,
    arrival: number,
    departure: number,
    status: IReservation['status'] = 'BOOKED',
    room_id = 'r1',
): IReservation => ({
    id,
    room_id,
    guest_id: `guest-of-${id}`,
    arrival_date: addDays(TODAY, arrival),
    departure_date: addDays(TODAY, departure),
    status,
});

/** Days are counted from today. */
const STAYS = [
    stay('leaving', -3, 0, 'CHECKED_IN'),
    stay('over', -3, 1, 'CHECKED_OUT', 'r2'),
    stay('around', -30, 30, 'BOOKED', 'r3'),
    stay('last-day', 6, 9, 'BOOKED', 'r2'),
    stay('next-week', 7, 9),
    stay('called-off', 1, 3, 'CANCELLED', 'r2'),
    stay('far', 40, 43),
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

const ids = (stays: IReservation[]): string[] => stays.map(({ id }) => id).sort();

test('the stays of some days are those with a night on them, the cancelled ones left out', async () => {
    const found = await service().findOverlapping(TODAY, addDays(TODAY, 7));
    // `leaving` has its last night before them, and `next-week` its first one after.
    assert.deepEqual(ids(found), ['around', 'last-day', 'over']);
});

test('the room calendar reads the guests of the stays it shows, and every room', async () => {
    const asked: string[][] = [];
    const data = await readStayWindow(TODAY, addDays(TODAY, 7), {
        reservations: service(),
        guests: {
            findNamesByIds: (wanted): Promise<[]> => {
                asked.push([...wanted].sort());
                return Promise.resolve([]);
            },
        },
        rooms: { findAll: (): Promise<[]> => Promise.resolve([]) },
    });
    assert.deepEqual(ids(data.stays), ['around', 'last-day', 'over']);
    assert.deepEqual(asked, [['guest-of-around', 'guest-of-last-day', 'guest-of-over']]);
});

const room: IRoom = {
    id: 'r1',
    number: '101',
    floor: 1,
    type_code: 'SINGLE',
    type: { th: 'ห้องเดี่ยว', en: 'Single' },
    rate: 900,
    status: 'READY',
};

test('a move is refused by a stay that is weeks off the days on screen', async () => {
    const context = { reservations: service(), room, today: TODAY };
    const onto = (arrival: number): Parameters<typeof checkMove>[1] => ({
        room_id: 'r1',
        arrival_date: addDays(TODAY, arrival),
        departure_date: addDays(TODAY, arrival + 2),
    });
    assert.equal((await checkMove('next-week', onto(41), context))?.error?.code, 'ROOM_TAKEN');
    assert.equal(
        (await checkMove('next-week', onto(50), context))?.result?.arrival_date,
        addDays(TODAY, 50),
    );
    assert.equal(await checkMove('nobody', onto(50), context), undefined);
});
