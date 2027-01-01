import { guardOf, isText, keyOf, type Guard } from '@dekui/desktop-shell';

import { STATUS_LABELS } from '../constants/status.constants.ts';
import type { ReservationStatus } from '../types/reservation-status.type.ts';

export interface IReservation {
    id: string;
    guest_id: string;
    room_id: string;
    /** ISO dates. The departure day is not a night of the stay. */
    arrival_date: string;
    departure_date: string;
    status: ReservationStatus;
}

export const isReservation: Guard<IReservation> = guardOf<IReservation>({
    id: isText,
    guest_id: isText,
    room_id: isText,
    arrival_date: isText,
    departure_date: isText,
    status: keyOf(STATUS_LABELS),
});
