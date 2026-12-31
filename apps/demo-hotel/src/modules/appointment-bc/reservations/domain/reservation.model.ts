import { daysBetween, guardOf, isText, keyOf, type Guard } from '@dekui/desktop-shell';

import { CHECK_OUT_REFUSAL_CODES } from './constants/refusals.constants.ts';
import { HOLDING_STATUSES, STATUS_LABELS } from './constants/status.constants.ts';
import type { IBookingRequest } from './interfaces/booking-request.interface.ts';
import type { IReservation } from './interfaces/reservation.interface.ts';
import type { CheckOutRefusal } from './types/check-out-refusal.type.ts';
import type { StayView } from './types/stay-view.type.ts';

export const nightsOf = (stay: Pick<IReservation, 'arrival_date' | 'departure_date'>): number =>
    daysBetween(stay.arrival_date, stay.departure_date);

export const holdsRoom = (stay: IReservation): boolean => HOLDING_STATUSES.includes(stay.status);

/** Is all of it asked for? A field of the form that is empty is null. */
export const isBookingRequest = (request: Partial<IBookingRequest>): request is IBookingRequest =>
    typeof request.guest_id === 'string' &&
    typeof request.room_id === 'string' &&
    typeof request.arrival_date === 'string' &&
    typeof request.nights === 'number';

/** The room has no other stay on any of those nights. */
export function isRoomFree(
    stays: IReservation[],
    roomId: string,
    arrival: string,
    departure: string,
): boolean {
    return !stays.some(
        (stay) =>
            stay.room_id === roomId &&
            holdsRoom(stay) &&
            arrival < stay.departure_date &&
            departure > stay.arrival_date,
    );
}

/** What the front desk asks for during a day. A late guest is still an arrival, or a departure. */
export function staysOf(stays: IReservation[], view: StayView, today: string): IReservation[] {
    const wanted: Record<StayView, (stay: IReservation) => boolean> = {
        arrivals: (stay) => stay.status === 'BOOKED' && stay.arrival_date <= today,
        'in-house': (stay) => stay.status === 'CHECKED_IN',
        departures: (stay) => stay.status === 'CHECKED_IN' && stay.departure_date <= today,
        all: () => true,
    };
    return stays.filter(wanted[view]);
}

export const isReservation: Guard<IReservation> = guardOf<IReservation>({
    id: isText,
    guest_id: isText,
    room_id: isText,
    arrival_date: isText,
    departure_date: isText,
    status: keyOf(STATUS_LABELS),
});

export const isCheckOutRefusal: Guard<CheckOutRefusal> = guardOf<CheckOutRefusal>({
    code: keyOf(CHECK_OUT_REFUSAL_CODES),
});
