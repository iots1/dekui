import assert from 'node:assert/strict';
import { test } from 'node:test';

import { onToday } from '../mock/seed.util.ts';
import type { IReservation } from '../src/modules/appointment-bc/reservations/domain/interfaces/reservation.interface.ts';
import {
    isRoomFree,
    staysOf,
} from '../src/modules/appointment-bc/reservations/domain/reservation.model.ts';
import {
    book,
    cancel,
    checkIn,
    checkOut,
    reschedule,
} from '../src/modules/appointment-bc/reservations/domain/stay.usecase.ts';
import type { IRoom } from '../src/modules/property-bc/rooms/domain/interfaces/room.interface.ts';
import { roomState } from '../src/modules/property-bc/rooms/domain/room-state.model.ts';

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
    assert.match(book({ ...request, arrival_date: TODAY }, [stay], TODAY).error ?? '', /taken/);
    assert.match(book({ ...request, arrival_date: '2027-03-09' }, [], TODAY).error ?? '', /passed/);
    assert.match(book({ ...request, nights: 0 }, [], TODAY).error ?? '', /night/);
});

test('check-in needs a booked, due stay and a ready room', () => {
    assert.equal(checkIn(stay, room, TODAY).result?.status, 'CHECKED_IN');
    assert.match(checkIn(stay, room, '2027-03-09').error ?? '', /not due/);
    assert.match(checkIn(stay, room, '2027-03-12').error ?? '', /ended/);
    assert.match(checkIn(stay, { ...room, status: 'CLEANING' }, TODAY).error ?? '', /not ready/);
    assert.match(checkIn({ ...stay, status: 'CANCELLED' }, room, TODAY).error ?? '', /booked/);
});

test('check-out leaves the room for cleaning, and only a booked stay is cancelled', () => {
    const inside: IReservation = { ...stay, status: 'CHECKED_IN' };
    const out = checkOut(inside, room).result;
    assert.equal(out?.stay.status, 'CHECKED_OUT');
    assert.equal(out.room.status, 'CLEANING');
    assert.equal(typeof checkOut(stay, room).error, 'string');
    assert.equal(cancel(stay).result?.status, 'CANCELLED');
    assert.equal(typeof cancel(inside).error, 'string');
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
        staysOf([stay, late, leaving], view, TODAY).map((s) => s.id);
    assert.deepEqual(ids('arrivals'), ['s1', 'late']);
    assert.deepEqual(ids('in-house'), ['leaving']);
    assert.deepEqual(ids('departures'), ['leaving']);
    assert.equal(ids('all').length, 3);
});

test('the room plan puts who is inside before how the room is', () => {
    assert.equal(roomState(room, [], TODAY).state, 'ready');
    assert.equal(roomState(room, [stay], TODAY).state, 'arriving');
    assert.equal(roomState({ ...room, status: 'CLEANING' }, [stay], TODAY).state, 'cleaning');
    assert.equal(roomState(room, [{ ...stay, status: 'CHECKED_IN' }], TODAY).state, 'occupied');
});

test('sample stays move with today', () => {
    const [row] = onToday([{ id: 'x', arrival_offset: -1, nights: 3 }], TODAY);
    assert.deepEqual(row, { id: 'x', arrival_date: '2027-03-09', departure_date: '2027-03-12' });
});

test('a booked stay moves to free nights or another room', () => {
    const other: IReservation = { ...stay, id: 's2', room_id: 'r2' };
    const context = { stays: [stay, other], room, today: TODAY };
    const later = { room_id: 'r1', arrival_date: '2027-03-11', departure_date: '2027-03-13' };
    // Its own nights are not in its way.
    assert.equal(reschedule(stay, later, context).result?.arrival_date, '2027-03-11');
    assert.match(reschedule(stay, { ...later, room_id: 'r2' }, context).error ?? '', /taken/);
    const past = { ...later, arrival_date: '2027-03-09' };
    assert.match(reschedule(stay, past, context).error ?? '', /passed/);
    const closed = { ...context, room: { ...room, status: 'MAINTENANCE' as const } };
    assert.match(reschedule(stay, { ...later, room_id: 'r3' }, closed).error ?? '', /maintenance/);
});

test('a guest who is in may only leave sooner or later', () => {
    const inside: IReservation = { ...stay, status: 'CHECKED_IN' };
    const context = { stays: [inside], room, today: TODAY };
    const longer = { room_id: 'r1', arrival_date: TODAY, departure_date: '2027-03-15' };
    assert.equal(reschedule(inside, longer, context).result?.departure_date, '2027-03-15');
    assert.match(reschedule(inside, { ...longer, room_id: 'r2' }, context).error ?? '', /keeps/);
    assert.match(
        reschedule(inside, { ...longer, departure_date: TODAY }, context).error ?? '',
        /one night/,
    );
    const done: IReservation = { ...stay, status: 'CHECKED_OUT' };
    assert.match(reschedule(done, longer, context).error ?? '', /booked or checked-in/);
});
