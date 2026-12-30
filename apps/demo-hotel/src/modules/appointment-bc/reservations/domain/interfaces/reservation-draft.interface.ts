import type { ReservationStatus } from '../types/reservation-status.type.ts';

export interface IReservationDraft {
    guest_id: string;
    room_id: string;
    /** ISO dates. The departure day is not a night of the stay. */
    arrival_date: string;
    departure_date: string;
    status: ReservationStatus;
}
