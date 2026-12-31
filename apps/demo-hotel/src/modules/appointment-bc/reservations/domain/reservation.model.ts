import { daysBetween, guardOf, isText, keyOf, type Guard } from '@dekui/desktop-shell';

import { STATUS_LABELS } from './constants/status.constants.ts';
import type { IBookingRequest } from './interfaces/booking-request.interface.ts';
import type { IReservation } from './interfaces/reservation.interface.ts';
import type { StayView } from './types/stay-view.type.ts';

export const nightsOf = (stay: Pick<IReservation, 'arrival_date' | 'departure_date'>): number =>
    daysBetween(stay.arrival_date, stay.departure_date);

/** Does it still keep its room? A cancelled or finished stay does not. */
export const holdsRoom = (stay: IReservation): boolean =>
    stay.status === 'BOOKED' || stay.status === 'CHECKED_IN';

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
        arrivals: (s) => s.status === 'BOOKED' && s.arrival_date <= today,
        'in-house': (s) => s.status === 'CHECKED_IN',
        departures: (s) => s.status === 'CHECKED_IN' && s.departure_date <= today,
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
