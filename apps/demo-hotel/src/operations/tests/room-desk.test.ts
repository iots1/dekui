import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, ApiClient, todayIso, type Fetch } from '@dekui/desktop-shell';
import { createMockFetch } from '@dekui/desktop-shell/mock';

import { mockResources as appointmentBc } from '../../modules/appointment-bc/mock/index.ts';
import { RESERVATIONS_ROUTES } from '../../modules/appointment-bc/reservations/domain/constants/routes.constants.ts';
import { ReservationRepository } from '../../modules/appointment-bc/reservations/infrastructure/repositories/reservation.repository.ts';
import { GuestRepository } from '../../modules/guest-bc/guests/infrastructure/repositories/guest.repository.ts';
import { mockResources as guestBc } from '../../modules/guest-bc/mock/index.ts';
import { mockResources as propertyBc } from '../../modules/property-bc/mock/index.ts';
import { RoomRepository } from '../../modules/property-bc/rooms/infrastructure/repositories/room.repository.ts';
import { deskFailureTextOf } from '../../modules/property-bc/rooms/presenter/desk-refusal.util.ts';
import { GuestStaysOperationsService } from '../guest-stays/infrastructure/guest-stays-operations.service.ts';
import { RoomDeskOperationsService } from '../room-desk/infrastructure/room-desk-operations.service.ts';

// The pretend server checks in by its own clock, so the rows stand around the real day.
const TODAY = todayIso();
const TOMORROW = addDays(TODAY, 1);

const ROWS: Record<string, unknown[]> = {
    rooms: [
        { id: 'r1', number: '101', floor: 1, type_code: 'SINGLE', rate: 1200, status: 'READY' },
        { id: 'r2', number: '102', floor: 1, type_code: 'SINGLE', rate: 1200, status: 'READY' },
        { id: 'r3', number: '103', floor: 1, type_code: 'SINGLE', rate: 1200, status: 'CLEANING' },
    ],
    guests: [
        { id: 'g1', name_th: 'ฮานะ', name_en: 'Hana', phone: '1' },
        { id: 'g2', name_th: 'เหว่ย', name_en: 'Wei', phone: '2' },
        { id: 'g3', name_th: 'ใหม่', name_en: 'Mai', phone: '3' },
    ],
    reservations: [
        {
            id: 's1',
            guest_id: 'g1',
            room_id: 'r1',
            arrival_date: TODAY,
            departure_date: TOMORROW,
            status: 'BOOKED',
        },
        {
            id: 's3',
            guest_id: 'g2',
            room_id: 'r3',
            arrival_date: TODAY,
            departure_date: TOMORROW,
            status: 'BOOKED',
        },
    ],
};

const stayOf = (id: string, guest_id: string, room_id: string): Record<string, string> => ({
    id,
    guest_id,
    room_id,
    arrival_date: TODAY,
    departure_date: TOMORROW,
    status: 'BOOKED',
});

/** The facades on the application's own tables, with a few rows of ours in them. */
function hotel(reservationRows?: unknown[]): {
    desk: RoomDeskOperationsService;
    guestStays: GuestStaysOperationsService;
    reservations: ReservationRepository;
    /** The next write does not reach the server. */
    failNext: () => void;
} {
    const saved = new Map<string, string>();
    const storage = {
        getItem: (key: string): string | null => saved.get(key) ?? null,
        setItem: (key: string, value: string): void => {
            saved.set(key, value);
        },
    };
    const resources = [...guestBc, ...propertyBc, ...appointmentBc].map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> =>
            Promise.resolve(
                resource.type === 'reservations' && reservationRows !== undefined
                    ? reservationRows
                    : (ROWS[resource.type] ?? []),
            ),
    }));
    const server = createMockFetch({ resources, storage, prefix: '', basePath: '/api' });
    let isAway = false;
    const fetch: Fetch = (url, init) => {
        if (!isAway || init.method === 'GET') return server(url, init);
        isAway = false;
        return Promise.reject(new Error('The server is away'));
    };
    const deps = { api: new ApiClient({ baseUrl: '/api', fetch }) };
    const reservations = new ReservationRepository(deps);
    return {
        desk: new RoomDeskOperationsService(
            new RoomRepository(deps),
            reservations,
            new GuestRepository(deps),
        ),
        guestStays: new GuestStaysOperationsService(reservations),
        reservations,
        failNext: (): void => {
            isAway = true;
        },
    };
}

test('the plan tells who is due in a room, and nothing of an empty one', async () => {
    const plan = await hotel().desk.findPlan(TODAY);
    const seen = plan.map(({ room, state, stay, guest }) => [
        room.number,
        state,
        stay,
        guest?.en ?? null,
    ]);
    assert.deepEqual(seen, [
        ['101', 'arriving', 'DUE', 'Hana'],
        ['102', 'ready', null, null],
        ['103', 'cleaning', 'DUE', 'Wei'],
    ]);
});

test('a guest checks in and out at the room, which is then left for cleaning', async () => {
    const { desk, reservations } = hotel();
    assert.equal((await desk.checkIn('r1', TODAY))?.error, undefined);
    assert.equal((await desk.findPlan(TODAY))[0]?.stay, 'IN_HOUSE');

    assert.equal((await desk.checkOut('r1', TODAY))?.result?.status, 'CLEANING');
    const [room] = await desk.findPlan(TODAY);
    assert.deepEqual([room?.state, room?.stay], ['cleaning', null]);
    const stay = (await reservations.findAll()).find(({ id }) => id === 's1');
    assert.equal(stay?.status, 'CHECKED_OUT');
});

test('a check-out that does not reach the server leaves the stay and the room as they were', async () => {
    const { desk, failNext } = hotel();
    await desk.checkIn('r1', TODAY);
    failNext();
    await assert.rejects(desk.checkOut('r1', TODAY), /Cannot reach the server/);
    const [room] = await desk.findPlan(TODAY);
    assert.deepEqual([room?.room.status, room?.stay], ['READY', 'IN_HOUSE']);
});

test('of two desks that check a guest in at once, the second is told why not', async () => {
    const { desk } = hotel();
    const [first, second] = await Promise.allSettled([
        desk.checkIn('r1', TODAY),
        desk.checkIn('r1', TODAY),
    ]);
    assert.equal(first.status, 'fulfilled');
    assert.ok(second.status === 'rejected');
    assert.equal(deskFailureTextOf(second.reason), 'Only a booked stay can be checked in');
});

test('of two desks that check a room out at once, the second is told why not', async () => {
    const { desk } = hotel();
    await desk.checkIn('r1', TODAY);
    const [first, second] = await Promise.allSettled([
        desk.checkOut('r1', TODAY),
        desk.checkOut('r1', TODAY),
    ]);
    assert.equal(first.status, 'fulfilled');
    assert.ok(second.status === 'rejected');
    assert.equal(deskFailureTextOf(second.reason), 'The guest is not checked in');
});

test('a refusal says why, and a room nobody is due in answers null', async () => {
    const { desk, reservations } = hotel();
    assert.equal((await desk.checkIn('r3', TODAY))?.error?.code, 'ROOM_NOT_READY');
    assert.equal((await desk.checkOut('r1', TODAY))?.error?.code, 'NOT_CHECKED_IN');
    assert.equal(await desk.checkIn('r2', TODAY), null);
    assert.equal(await desk.checkOut('r2', TODAY), null);
    assert.ok((await reservations.findAll()).every(({ status }) => status === 'BOOKED'));
});

test('a guest with a stay is known to have one', async () => {
    const { guestStays } = hotel();
    assert.equal(await guestStays.hasAny('g1'), true);
    assert.equal(await guestStays.hasAny('g3'), false);
});

test('the links lead to the stays of that room and of that guest', () => {
    const { desk, guestStays } = hotel();
    const room = { route: RESERVATIONS_ROUTES.room, params: { room: 'r1' } };
    const guest = { route: RESERVATIONS_ROUTES.guest, params: { guest: 'g1' } };
    assert.deepEqual(desk.linkToStays('r1'), room);
    assert.deepEqual(guestStays.linkTo('g1'), guest);
});

test('the plan keeps a guest past the departure day in the room, and no ended booking', async () => {
    const rows = [
        {
            ...stayOf('late', 'g1', 'r1'),
            arrival_date: addDays(TODAY, -9),
            departure_date: addDays(TODAY, -1),
            status: 'CHECKED_IN',
        },
        {
            ...stayOf('ended', 'g2', 'r2'),
            arrival_date: addDays(TODAY, -9),
            departure_date: TODAY,
        },
        { ...stayOf('gone', 'g3', 'r3'), status: 'CANCELLED' },
    ];
    const plan = await hotel(rows).desk.findPlan(TODAY);
    assert.deepEqual(
        plan.map(({ state, stay, guest }) => [state, stay, guest?.en ?? null]),
        [
            ['occupied', 'IN_HOUSE', 'Hana'],
            ['ready', null, null],
            ['cleaning', null, null],
        ],
    );
});
