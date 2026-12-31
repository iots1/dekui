import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiClient, createMockFetch } from '@dekui/desktop-shell';

import { mockResources } from '../mock/index.ts';
import { ReservationService } from '../src/modules/appointment-bc/reservations/api/reservation.service.ts';
import { GuestService } from '../src/modules/guest-bc/guests/api/guest.service.ts';
import { RoomService } from '../src/modules/property-bc/rooms/api/room.service.ts';
import { CalendarViewsOperationsService } from '../src/operations/calendar-views/api/calendar-views-operations.service.ts';
import { GuestStaysOperationsService } from '../src/operations/guest-stays/api/guest-stays-operations.service.ts';
import { RoomDeskOperationsService } from '../src/operations/room-desk/api/room-desk-operations.service.ts';
import { modules } from '../src/registry.config.ts';

const TODAY = '2027-03-10';
const TOMORROW = '2027-03-11';

const ROWS: Record<string, unknown[]> = {
    rooms: [
        { id: 'r1', number: '101', floor: 1, status: 'READY' },
        { id: 'r2', number: '102', floor: 1, status: 'READY' },
        { id: 'r3', number: '103', floor: 1, status: 'CLEANING' },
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

/** The facades on the application's own tables, with a few rows of ours in them. */
function hotel(): {
    desk: RoomDeskOperationsService;
    guestStays: GuestStaysOperationsService;
    reservations: ReservationService;
} {
    const saved = new Map<string, string>();
    const storage = {
        getItem: (key: string): string | null => saved.get(key) ?? null,
        setItem: (key: string, value: string): void => {
            saved.set(key, value);
        },
    };
    const resources = mockResources.map((resource) => ({
        ...resource,
        seed: (): Promise<unknown> => Promise.resolve(ROWS[resource.type] ?? []),
    }));
    const fetch = createMockFetch({ resources, storage, prefix: '', basePath: '/api' });
    const deps = { api: new ApiClient({ baseUrl: '/api', fetch }) };
    const reservations = new ReservationService(deps);
    return {
        desk: new RoomDeskOperationsService(
            new RoomService(deps),
            reservations,
            new GuestService(deps),
        ),
        guestStays: new GuestStaysOperationsService(reservations),
        reservations,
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

test('a refusal says why, and a room nobody is due in answers null', async () => {
    const { desk, reservations } = hotel();
    assert.match((await desk.checkIn('r3', TODAY))?.error ?? '', /not ready/);
    assert.match((await desk.checkOut('r1', TODAY))?.error ?? '', /not checked in/);
    assert.equal(await desk.checkIn('r2', TODAY), null);
    assert.equal(await desk.checkOut('r2', TODAY), null);
    assert.ok((await reservations.findAll()).every(({ status }) => status === 'BOOKED'));
});

test('a guest with a stay is known to have one', async () => {
    const { guestStays } = hotel();
    assert.equal(await guestStays.hasAny('g1'), true);
    assert.equal(await guestStays.hasAny('g3'), false);
});

test('every link between contexts leads to a route the application has', () => {
    const { desk, guestStays } = hotel();
    const links = [
        desk.linkToStays('r1'),
        guestStays.linkTo('g1'),
        new CalendarViewsOperationsService().linkTo('week'),
    ];
    const routes = modules.flatMap((m) => m.routes ?? []).map(({ name }) => name);
    for (const { route } of links) assert.ok(routes.includes(route), route);
});

test('the application provides what its contexts say they need', () => {
    const api = new ApiClient({
        baseUrl: '/api',
        fetch: (): Promise<never> => Promise.reject(new Error()),
    });
    const provided = modules.flatMap((m) => Object.keys(m.services?.({ api }) ?? {}));
    for (const name of ['roomDesk', 'guestStays', 'calendarViews']) {
        assert.ok(provided.includes(name), name);
    }
});
