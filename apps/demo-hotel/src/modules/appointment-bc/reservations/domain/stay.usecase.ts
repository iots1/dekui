/** What can happen to a reservation, and what that does to its room. */
import { addDays } from '@dekui/desktop-shell';

import type { Outcome } from '../../../../shared/domain/types/outcome.type.ts';
import type { IRoom } from '../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { IBookingRequest } from './interfaces/booking-request.interface.ts';
import type { IReservationDraft } from './interfaces/reservation-draft.interface.ts';
import type { IReservation } from './interfaces/reservation.interface.ts';
import { isRoomFree } from './reservation.model.ts';
import type { BookingRefusal } from './types/booking-refusal.type.ts';
import type { CancelRefusal } from './types/cancel-refusal.type.ts';
import type { CheckInRefusal } from './types/check-in-refusal.type.ts';
import type { CheckOutRefusal } from './types/check-out-refusal.type.ts';
import type { RescheduleRefusal } from './types/reschedule-refusal.type.ts';
import type { StayPlace } from './types/stay-place.type.ts';

export function checkIn(
    stay: IReservation,
    room: IRoom,
    today: string,
): Outcome<IReservation, CheckInRefusal> {
    if (stay.status !== 'BOOKED') return { error: { code: 'CHECK_IN_NOT_BOOKED' } };
    if (stay.arrival_date > today) return { error: { code: 'NOT_DUE' } };
    if (stay.departure_date <= today) return { error: { code: 'STAY_ENDED' } };
    if (room.status !== 'READY') return { error: { code: 'ROOM_NOT_READY', room: room.number } };
    return { result: { ...stay, status: 'CHECKED_IN' } };
}

/** The room is left for housekeeping. */
export function checkOut(
    stay: IReservation,
    room: IRoom,
): Outcome<{ stay: IReservation; room: IRoom }, CheckOutRefusal> {
    if (stay.status !== 'CHECKED_IN') return { error: { code: 'NOT_CHECKED_IN' } };
    return {
        result: {
            stay: { ...stay, status: 'CHECKED_OUT' },
            room: { ...room, status: 'CLEANING' },
        },
    };
}

export function cancel(stay: IReservation): Outcome<IReservation, CancelRefusal> {
    if (stay.status !== 'BOOKED') return { error: { code: 'CANCEL_NOT_BOOKED' } };
    return { result: { ...stay, status: 'CANCELLED' } };
}

export function book(
    request: IBookingRequest,
    stays: IReservation[],
    today: string,
): Outcome<IReservationDraft, BookingRefusal> {
    const { guest_id, room_id, arrival_date, nights } = request;
    if (arrival_date < today) return { error: { code: 'ARRIVAL_PASSED' } };
    if (!Number.isInteger(nights) || nights < 1) return { error: { code: 'NO_NIGHT' } };
    const departure_date = addDays(arrival_date, nights);
    if (!isRoomFree(stays, room_id, arrival_date, departure_date)) {
        return { error: { code: 'ROOM_TAKEN' } };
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
): Outcome<IReservation, RescheduleRefusal> {
    if (stay.status !== 'BOOKED' && stay.status !== 'CHECKED_IN') {
        return { error: { code: 'STAY_CLOSED' } };
    }
    const isMoved = room_id !== stay.room_id;
    if (stay.status === 'CHECKED_IN') {
        if (isMoved || arrival_date !== stay.arrival_date) {
            return { error: { code: 'ROOM_AND_ARRIVAL_FIXED' } };
        }
        if (departure_date < today) return { error: { code: 'DEPARTURE_PASSED' } };
    } else if (arrival_date !== stay.arrival_date && arrival_date < today) {
        return { error: { code: 'ARRIVAL_PASSED' } };
    }
    if (departure_date <= arrival_date) return { error: { code: 'NO_NIGHT' } };
    if (isMoved && room.status === 'MAINTENANCE') {
        return { error: { code: 'ROOM_CLOSED', room: room.number } };
    }
    const others = stays.filter((other) => other.id !== stay.id);
    if (!isRoomFree(others, room_id, arrival_date, departure_date)) {
        return { error: { code: 'ROOM_TAKEN' } };
    }
    return { result: { ...stay, room_id, arrival_date, departure_date } };
}
