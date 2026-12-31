import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IReservation } from '../../modules/appointment-bc/reservations/domain/interfaces/reservation.interface.ts';
import type { IRoom } from '../../modules/property-bc/rooms/domain/interfaces/room.interface.ts';
import { roomState } from '../room-desk/domain/room-state.model.ts';

const TODAY = '2027-03-10';
const room: IRoom = {
    id: 'r1',
    number: '101',
    floor: 1,
    type_code: 'SINGLE',
    type: { th: 'เตียงเดี่ยว', en: 'Single' },
    rate: 1200,
    status: 'READY',
};
const stay: IReservation = {
    id: 's1',
    guest_id: 'g1',
    room_id: 'r1',
    arrival_date: TODAY,
    departure_date: '2027-03-12',
    status: 'BOOKED',
};

test('the room plan puts who is inside before how the room is', () => {
    assert.equal(roomState(room, [], TODAY).state, 'ready');
    assert.equal(roomState(room, [stay], TODAY).state, 'arriving');
    assert.equal(roomState({ ...room, status: 'CLEANING' }, [stay], TODAY).state, 'cleaning');
    assert.equal(roomState(room, [{ ...stay, status: 'CHECKED_IN' }], TODAY).state, 'occupied');
});
