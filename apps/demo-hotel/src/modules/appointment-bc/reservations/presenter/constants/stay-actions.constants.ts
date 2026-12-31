import { RESERVATIONS_PERMISSIONS } from '../../domain/constants/permissions.constants.ts';
import type { ReservationStatus } from '../../domain/types/reservation-status.type.ts';
import type { StayAction } from '../types/stay-action.type.ts';

/** What a stay of each status can still go through, in the order a menu lists it. */
export const STATUS_ACTIONS: Readonly<Record<ReservationStatus, readonly StayAction[]>> = {
    BOOKED: ['check-in', 'move', 'change-departure', 'cancel'],
    CHECKED_IN: ['check-out', 'change-departure'],
    CHECKED_OUT: [],
    CANCELLED: [],
};

export const STAY_ACTION_PERMISSIONS: Readonly<Record<StayAction, string>> = {
    'check-in': RESERVATIONS_PERMISSIONS.checkIn,
    'check-out': RESERVATIONS_PERMISSIONS.checkOut,
    cancel: RESERVATIONS_PERMISSIONS.cancel,
    move: RESERVATIONS_PERMISSIONS.reschedule,
    'change-departure': RESERVATIONS_PERMISSIONS.reschedule,
};
