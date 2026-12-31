/** A check-out writes the room and then the stay, and says when only the first was taken. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IRoom } from '../../property-bc/rooms/domain/interfaces/room.interface.ts';
import { writeCheckOut } from '../reservations/domain/check-out.usecase.ts';
import type { IReservation } from '../reservations/domain/interfaces/reservation.interface.ts';

const room: IRoom = {
    id: 'r1',
    number: '101',
    floor: 1,
    type_code: 'SINGLE',
    type: { th: 'เตียงเดี่ยว', en: 'Single' },
    rate: 1200,
    status: 'CLEANING',
};
const stay: IReservation = {
    id: 's1',
    guest_id: 'g1',
    room_id: 'r1',
    arrival_date: '2027-03-10',
    departure_date: '2027-03-11',
    status: 'CHECKED_OUT',
};

function writers(failing: 'rooms' | 'reservations' | null): {
    written: string[];
    reservations: { setStatus: (id: string, status: string) => Promise<void> };
    rooms: { setStatus: (id: string, status: string) => Promise<IRoom> };
} {
    const written: string[] = [];
    const write = (table: string, status: string): Promise<void> => {
        if (table === failing) return Promise.reject(new Error('The server is away'));
        written.push(`${table} ${status}`);
        return Promise.resolve();
    };
    return {
        written,
        reservations: { setStatus: (_, status) => write('reservations', status) },
        rooms: { setStatus: async (_, status) => (await write('rooms', status), room) },
    };
}

test('a check-out writes the room first', async () => {
    const services = writers(null);
    assert.deepEqual(await writeCheckOut({ stay, room }, services), { result: room });
    assert.deepEqual(services.written, ['rooms CLEANING', 'reservations CHECKED_OUT']);
});

test('a room that is not written leaves the stay as it is', async () => {
    const services = writers('rooms');
    await assert.rejects(writeCheckOut({ stay, room }, services), /away/);
    assert.deepEqual(services.written, []);
});

test('a stay that is not written after its room is told as half done', async () => {
    const services = writers('reservations');
    const { error } = await writeCheckOut({ stay, room }, services);
    assert.deepEqual([error?.code, error?.room], ['STAY_STILL_IN', '101']);
    assert.match(String(error?.cause), /away/);
    assert.deepEqual(services.written, ['rooms CLEANING']);
});
