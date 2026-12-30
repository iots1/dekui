import { daysBetween } from '@dekui/desktop-shell';

import { t } from '../reservations.text.ts';

export type ReservationStatus = 'BOOKED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED';

export const STATUS_LABELS: Record<ReservationStatus, string> = {
    BOOKED: t('Booked'),
    CHECKED_IN: t('Checked in'),
    CHECKED_OUT: t('Checked out'),
    CANCELLED: t('Cancelled'),
};

export interface ReservationDraft {
    guest_id: string;
    room_id: string;
    /** ISO dates. The departure day is not a night of the stay. */
    arrival_date: string;
    departure_date: string;
    status: ReservationStatus;
}

export interface Reservation extends ReservationDraft {
    id: string;
}

export const nightsOf = (stay: Pick<Reservation, 'arrival_date' | 'departure_date'>): number =>
    daysBetween(stay.arrival_date, stay.departure_date);

/** Does it still keep its room? A cancelled or finished stay does not. */
export const holdsRoom = (stay: Reservation): boolean =>
    stay.status === 'BOOKED' || stay.status === 'CHECKED_IN';

/** The room has no other stay on any of those nights. */
export function isRoomFree(
    stays: Reservation[],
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

export type StayView = 'arrivals' | 'in-house' | 'departures' | 'all';

/** What the front desk asks for during a day. A late guest is still an arrival, or a departure. */
export function staysOf(stays: Reservation[], view: StayView, today: string): Reservation[] {
    const wanted: Record<StayView, (stay: Reservation) => boolean> = {
        arrivals: (s) => s.status === 'BOOKED' && s.arrival_date <= today,
        'in-house': (s) => s.status === 'CHECKED_IN',
        departures: (s) => s.status === 'CHECKED_IN' && s.departure_date <= today,
        all: () => true,
    };
    return stays.filter(wanted[view]);
}
