/** What can happen to a reservation, and what that does to its room. */
import { addDays } from '@dekui/desktop-shell';

import type { Outcome } from '../../../../shared/domain/types/outcome.type.ts';
import type { IRoom } from '../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import { t } from '../reservations.text.ts';
import type { IBookingRequest } from './interfaces/booking-request.interface.ts';
import type { IReservationDraft } from './interfaces/reservation-draft.interface.ts';
import type { IReservation } from './interfaces/reservation.interface.ts';
import { isRoomFree } from './reservation.model.ts';
import type { StayPlace } from './types/stay-place.type.ts';

export function checkIn(stay: IReservation, room: IRoom, today: string): Outcome<IReservation> {
    if (stay.status !== 'BOOKED') return { error: t('Only a booked stay can be checked in') };
    if (stay.arrival_date > today) return { error: t('The guest is not due yet') };
    if (stay.departure_date <= today) return { error: t('This stay has already ended') };
    if (room.status !== 'READY')
        return { error: t('Room {room} is not ready', { room: room.number }) };
    return { result: { ...stay, status: 'CHECKED_IN' } };
}

/** The room is left for housekeeping. */
export function checkOut(
    stay: IReservation,
    room: IRoom,
): Outcome<{ stay: IReservation; room: IRoom }> {
    if (stay.status !== 'CHECKED_IN') return { error: t('The guest is not checked in') };
    return {
        result: {
            stay: { ...stay, status: 'CHECKED_OUT' },
            room: { ...room, status: 'CLEANING' },
        },
    };
}

export function cancel(stay: IReservation): Outcome<IReservation> {
    if (stay.status !== 'BOOKED') return { error: t('Only a booked stay can be cancelled') };
    return { result: { ...stay, status: 'CANCELLED' } };
}

export function book(
    request: IBookingRequest,
    stays: IReservation[],
    today: string,
): Outcome<IReservationDraft> {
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

/**
 * A booked stay may move to other nights or another room. A guest who is in keeps the room and
 * the arrival day, and may only leave sooner or later.
 */
export function reschedule(
    stay: IReservation,
    { room_id, arrival_date, departure_date }: StayPlace,
    { stays, room, today }: { stays: IReservation[]; room: IRoom; today: string },
): Outcome<IReservation> {
    if (stay.status !== 'BOOKED' && stay.status !== 'CHECKED_IN') {
        return { error: t('Only a booked or checked-in stay can change') };
    }
    const isMoved = room_id !== stay.room_id;
    if (stay.status === 'CHECKED_IN') {
        if (isMoved || arrival_date !== stay.arrival_date) {
            return { error: t('A guest who is in keeps the room and the arrival day') };
        }
        if (departure_date < today) return { error: t('The departure day has passed') };
    } else if (arrival_date !== stay.arrival_date && arrival_date < today) {
        return { error: t('The arrival day has passed') };
    }
    if (departure_date <= arrival_date) return { error: t('A stay is at least one night') };
    if (isMoved && room.status === 'MAINTENANCE') {
        return { error: t('Room {room} is closed for maintenance', { room: room.number }) };
    }
    const others = stays.filter((other) => other.id !== stay.id);
    if (!isRoomFree(others, room_id, arrival_date, departure_date)) {
        return { error: t('The room is taken on those nights') };
    }
    return { result: { ...stay, room_id, arrival_date, departure_date } };
}
