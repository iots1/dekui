/** A check-out is one request: the stay and its room are written together, or neither. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, type MockSession } from '@dekui/desktop-shell';

import { RoomRepository } from '../../property-bc/rooms/infrastructure/repositories/room.repository.ts';
import { RESERVATIONS_PERMISSIONS } from '../reservations/domain/constants/permissions.constants.ts';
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
