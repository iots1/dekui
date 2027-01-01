import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { IRoom } from '../../property-bc/rooms/domain/models/room.model.ts';
import type { IReservation } from '../reservations/domain/models/reservation.model.ts';
import {
    isBookingRequest,
    isRoomFree,
    staysOf,
} from '../reservations/domain/usecases/occupancy.usecase.ts';
import {
    book,
    cancel,
    checkIn,
    checkOut,
    reschedule,
} from '../reservations/domain/usecases/stay.usecase.ts';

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

test('a room is free on the day its guest leaves, and taken on any night between', () => {
    assert.equal(isRoomFree([stay], 'r1', '2027-03-12', '2027-03-13'), true);
    assert.equal(isRoomFree([stay], 'r1', '2027-03-09', TODAY), true);
    assert.equal(isRoomFree([stay], 'r1', '2027-03-11', '2027-03-14'), false);
    assert.equal(isRoomFree([{ ...stay, status: 'CANCELLED' }], 'r1', TODAY, '2027-03-11'), true);
    assert.equal(isRoomFree([stay], 'r2', TODAY, '2027-03-11'), true);
});

test('booking refuses a taken room, a past day and less than a night', () => {
    const request = { guest_id: 'g2', room_id: 'r1', arrival_date: '2027-03-12', nights: 2 };
    assert.deepEqual(book(request, [stay], TODAY).result?.departure_date, '2027-03-14');
    assert.equal(
        book({ ...request, arrival_date: TODAY }, [stay], TODAY).error?.code,
        'ROOM_TAKEN',
    );
    assert.equal(
        book({ ...request, arrival_date: '2027-03-09' }, [], TODAY).error?.code,
        'ARRIVAL_PASSED',
    );
    assert.equal(book({ ...request, nights: 0 }, [], TODAY).error?.code, 'NO_NIGHT');
});

test('a booking is asked for only when every field is there', () => {
    const request = { guest_id: 'g1', room_id: 'r1', arrival_date: TODAY, nights: 1 };
    assert.equal(isBookingRequest(request), true);
    for (const field of Object.keys(request)) {
        assert.equal(isBookingRequest({ ...request, [field]: undefined }), false, field);
        assert.equal(isBookingRequest({ ...request, [field]: null }), false, field);
    }
});

test('check-in needs a booked, due stay and a ready room', () => {
    assert.equal(checkIn(stay, room, TODAY).result?.status, 'CHECKED_IN');
    assert.equal(checkIn(stay, room, '2027-03-09').error?.code, 'NOT_DUE');
    assert.equal(checkIn(stay, room, '2027-03-12').error?.code, 'STAY_ENDED');
    assert.equal(
        checkIn(stay, { ...room, status: 'CLEANING' }, TODAY).error?.code,
        'ROOM_NOT_READY',
    );
    assert.equal(
        checkIn({ ...stay, status: 'CANCELLED' }, room, TODAY).error?.code,
        'CHECK_IN_NOT_BOOKED',
    );
});

test('check-out leaves the room for cleaning, and only a booked stay is cancelled', () => {
    const inside: IReservation = { ...stay, status: 'CHECKED_IN' };
    const out = checkOut(inside, room).result;
    assert.equal(out?.stay.status, 'CHECKED_OUT');
    assert.equal(out.room.status, 'CLEANING');
    assert.equal(checkOut(stay, room).error?.code, 'NOT_CHECKED_IN');
    assert.equal(cancel(stay).result?.status, 'CANCELLED');
    assert.equal(cancel(inside).error?.code, 'CANCEL_NOT_BOOKED');
});

test('the lists of the day, late guests included', () => {
    const late: IReservation = { ...stay, id: 'late', arrival_date: '2027-03-09' };
    const leaving: IReservation = {
        ...stay,
        id: 'leaving',
        status: 'CHECKED_IN',
        departure_date: TODAY,
    };
    const ids = (view: Parameters<typeof staysOf>[1]): string[] =>
        staysOf([stay, late, leaving], view, TODAY).map((row) => row.id);
    assert.deepEqual(ids('arrivals'), ['s1', 'late']);
    assert.deepEqual(ids('in-house'), ['leaving']);
    assert.deepEqual(ids('departures'), ['leaving']);
    assert.equal(ids('all').length, 3);
});

test('a booked stay moves to free nights or another room', () => {
    const other: IReservation = { ...stay, id: 's2', room_id: 'r2' };
    const context = { stays: [stay, other], room, today: TODAY };
    const later = { room_id: 'r1', arrival_date: '2027-03-11', departure_date: '2027-03-13' };
    // Its own nights are not in its way.
    assert.equal(reschedule(stay, later, context).result?.arrival_date, '2027-03-11');
    assert.equal(reschedule(stay, { ...later, room_id: 'r2' }, context).error?.code, 'ROOM_TAKEN');
    const past = { ...later, arrival_date: '2027-03-09' };
    assert.equal(reschedule(stay, past, context).error?.code, 'ARRIVAL_PASSED');
    const closed = { ...context, room: { ...room, status: 'MAINTENANCE' as const } };
    assert.equal(reschedule(stay, { ...later, room_id: 'r3' }, closed).error?.code, 'ROOM_CLOSED');
});

test('a guest who is in may only leave sooner or later', () => {
    const inside: IReservation = { ...stay, status: 'CHECKED_IN' };
    const context = { stays: [inside], room, today: TODAY };
    const longer = { room_id: 'r1', arrival_date: TODAY, departure_date: '2027-03-15' };
    assert.equal(reschedule(inside, longer, context).result?.departure_date, '2027-03-15');
    assert.equal(
        reschedule(inside, { ...longer, room_id: 'r2' }, context).error?.code,
        'ROOM_AND_ARRIVAL_FIXED',
    );
    assert.equal(
        reschedule(inside, { ...longer, departure_date: TODAY }, context).error?.code,
        'NO_NIGHT',
    );
    const done: IReservation = { ...stay, status: 'CHECKED_OUT' };
    assert.equal(reschedule(done, longer, context).error?.code, 'STAY_CLOSED');
});
