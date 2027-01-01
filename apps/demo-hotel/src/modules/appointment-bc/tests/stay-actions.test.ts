/** What the server does to a stay in one request, asking the rule of the rows as they are now. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, ApiError, todayIso } from '@dekui/desktop-shell';
import type { MockSession } from '@dekui/desktop-shell/mock';

import { RoomRepository } from '../../property-bc/rooms/infrastructure/repositories/room.repository.ts';
import { RESERVATIONS_PERMISSIONS } from '../reservations/domain/constants/permissions.constants.ts';
import type { ReservationStatus } from '../reservations/domain/types/reservation-status.type.ts';
import { ReservationRepository } from '../reservations/infrastructure/repositories/reservation.repository.ts';
import { stayFailureTextOf } from '../reservations/presenter/stay-refusal.util.ts';
import { office } from './office.util.ts';

const ROWS = {
    rooms: [
        { id: 'r1', number: '101', floor: 1, type_code: 'SINGLE', rate: 1200, status: 'READY' },
    ],
    reservations: [
        {
            id: 'in',
            guest_id: 'g1',
            room_id: 'r1',
            arrival_date: '2027-03-10',
            departure_date: '2027-03-12',
            status: 'CHECKED_IN',
        },
    ],
};

function desk(options: { session?: MockSession; isStopping?: boolean } = {}): {
    reservations: ReservationRepository;
    rooms: RoomRepository;
    stored: () => Promise<string>;
    /** What the stay and the room are now. */
    states: () => Promise<[string | undefined, string | undefined]>;
} {
    const { api, stored } = office(ROWS, options);
    const reservations = new ReservationRepository({ api });
    const rooms = new RoomRepository({ api });
    return {
        reservations,
        rooms,
        stored,
        states: async (): Promise<[string | undefined, string | undefined]> => {
            const [stay] = await reservations.findAll();
            const [room] = await rooms.findAll();
            return [stay?.status, room?.status];
        },
    };
}

test('a check-out writes the stay and leaves the room for cleaning', async () => {
    const { reservations, states } = desk();
    assert.equal((await reservations.checkOut('in')).status, 'CHECKED_OUT');
    assert.deepEqual(await states(), ['CHECKED_OUT', 'CLEANING']);
});

test('the second front desk to check a stay out is refused, and nothing is written', async () => {
    const { reservations, rooms, states } = desk();
    await reservations.checkOut('in');
    // Housekeeping has been in since.
    await rooms.setStatus('r1', 'READY');
    const error: unknown = await reservations.checkOut('in').then(
        () => null,
        (caught: unknown) => caught,
    );
    assert.ok(error instanceof ApiError);
    assert.deepEqual([error.status, error.errors[0]?.code], [409, 'NOT_CHECKED_IN']);
    assert.equal(stayFailureTextOf(error), 'The guest is not checked in');
    assert.deepEqual(await states(), ['CHECKED_OUT', 'READY']);
});

test('who may not check out is refused, though the stays may be read', async () => {
    const { reservations, states } = desk({
        session: { permissions: [RESERVATIONS_PERMISSIONS.list, 'page:view_rooms'] },
    });
    await assert.rejects(reservations.checkOut('in'), { status: 403 });
    assert.deepEqual(await states(), ['CHECKED_IN', 'READY']);
});

test('a check-out that stops between its two writes leaves both as they were', async (context) => {
    context.mock.method(console, 'error', () => undefined);
    const { reservations, states, stored } = desk({ isStopping: true });
    assert.deepEqual(await states(), ['CHECKED_IN', 'READY']);
    const before = await stored();
    await assert.rejects(reservations.checkOut('in'), { status: 500 });
    assert.equal(await stored(), before);
});

test('a failure that is no refusal is told as it came', () => {
    assert.equal(stayFailureTextOf(new Error('The server is away')), 'The server is away');
});

// The server checks in by its own clock, so these rows stand around the real day.
const TODAY = todayIso();

/** A stay that may be checked in today, but for what is said otherwise. */
function due(
    { arrival = 0, nights = 2, status = 'BOOKED', room = 'READY' } = {},
    session?: MockSession,
): ReturnType<typeof office> & { reservations: ReservationRepository } {
    const arrival_date = addDays(TODAY, arrival);
    const rows = {
        rooms: [{ ...ROWS.rooms[0], status: room }],
        reservations: [
            {
                id: 'due',
                guest_id: 'g1',
                room_id: 'r1',
                arrival_date,
                departure_date: addDays(arrival_date, nights),
                status,
            },
        ],
    };
    const server = office(rows, session === undefined ? {} : { session });
    return { ...server, reservations: new ReservationRepository({ api: server.api }) };
}

const failureOf = (asked: Promise<unknown>): Promise<unknown> =>
    asked.then(
        () => null,
        (caught: unknown) => caught,
    );

test('a check-in is written once, and the second front desk is told why not', async () => {
    const { reservations, stored } = due();
    assert.equal((await reservations.checkIn('due')).status, 'CHECKED_IN');
    const before = await stored();
    const error = await failureOf(reservations.checkIn('due'));
    assert.equal(stayFailureTextOf(error), 'Only a booked stay can be checked in');
    assert.equal(await stored(), before);
});

test('the server refuses a check-in by the rows as they are, whatever the page showed', async () => {
    const refused: [Parameters<typeof due>[0], string][] = [
        [{ status: 'CANCELLED' }, 'Only a booked stay can be checked in'],
        [{ arrival: 1 }, 'The guest is not due yet'],
        [{ arrival: -2 }, 'This stay has already ended'],
        [{ room: 'CLEANING' }, 'Room 101 is not ready'],
        [{ room: 'MAINTENANCE' }, 'Room 101 is not ready'],
    ];
    for (const [rows, words] of refused) {
        const { reservations, stored } = due(rows);
        const before = await stored();
        const error = await failureOf(reservations.checkIn('due'));
        assert.ok(error instanceof ApiError, words);
        assert.equal(error.status, 409, words);
        assert.equal(stayFailureTextOf(error), words);
        assert.equal(await stored(), before, words);
    }
});

test('a stay is checked in by its action only, and by who may', async () => {
    const status: ReservationStatus = 'CHECKED_IN';
    const clerk = due({}, { permissions: [RESERVATIONS_PERMISSIONS.checkIn] });
    const ofClerk = await clerk.stored();
    await assert.rejects(clerk.reservations.setStatus('due', status), { status: 403 });
    assert.equal(await clerk.stored(), ofClerk);

    const reader = due({}, { permissions: [RESERVATIONS_PERMISSIONS.list, 'page:view_rooms'] });
    const ofReader = await reader.stored();
    await assert.rejects(reader.reservations.checkIn('due'), { status: 403 });
    assert.equal(await reader.stored(), ofReader);
});
