/** What can happen to a reservation, and what that does to its room. */
import { addDays } from '@dekui/desktop-shell';

import type { Room } from '../../rooms/domain/room.model.ts';
import { t } from '../reservations.text.ts';
import { isRoomFree, type Reservation, type ReservationDraft } from './reservation.model.ts';

export type Outcome<Result> =
    { result: Result; error?: undefined } | { result?: undefined; error: string };

export function checkIn(stay: Reservation, room: Room, today: string): Outcome<Reservation> {
    if (stay.status !== 'BOOKED') return { error: t('Only a booked stay can be checked in') };
    if (stay.arrival_date > today) return { error: t('The guest is not due yet') };
    if (stay.departure_date <= today) return { error: t('This stay has already ended') };
    if (room.status !== 'READY')
        return { error: t('Room {room} is not ready', { room: room.number }) };
    return { result: { ...stay, status: 'CHECKED_IN' } };
}

/** The room is left for housekeeping. */
export function checkOut(
    stay: Reservation,
    room: Room,
): Outcome<{ stay: Reservation; room: Room }> {
    if (stay.status !== 'CHECKED_IN') return { error: t('The guest is not checked in') };
    return {
        result: {
            stay: { ...stay, status: 'CHECKED_OUT' },
            room: { ...room, status: 'CLEANING' },
        },
    };
}

export function cancel(stay: Reservation): Outcome<Reservation> {
    if (stay.status !== 'BOOKED') return { error: t('Only a booked stay can be cancelled') };
    return { result: { ...stay, status: 'CANCELLED' } };
}

export interface BookingRequest {
    guest_id: string;
    room_id: string;
    arrival_date: string;
    nights: number;
}

export function book(
    request: BookingRequest,
    stays: Reservation[],
    today: string,
): Outcome<ReservationDraft> {
    const { guest_id, room_id, arrival_date, nights } = request;
    if (arrival_date < today) return { error: t('The arrival day has passed') };
    if (!Number.isInteger(nights) || nights < 1)
        return { error: t('A stay is at least one night') };
    const departure_date = addDays(arrival_date, nights);
    if (!isRoomFree(stays, room_id, arrival_date, departure_date)) {
        return { error: t('The room is taken on those nights') };
    }
    return { result: { guest_id, room_id, arrival_date, departure_date, status: 'BOOKED' } };
}
