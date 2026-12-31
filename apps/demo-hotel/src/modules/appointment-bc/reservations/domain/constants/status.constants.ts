import { t } from '../../reservations.text.ts';
import type { ReservationStatus } from '../types/reservation-status.type.ts';

/** A stay with one of these still keeps its room. A cancelled or finished one does not. */
export const HOLDING_STATUSES: readonly ReservationStatus[] = ['BOOKED', 'CHECKED_IN'];

export const STATUS_LABELS: Readonly<Record<ReservationStatus, string>> = {
    BOOKED: t('Booked'),
    CHECKED_IN: t('Checked in'),
    CHECKED_OUT: t('Checked out'),
    CANCELLED: t('Cancelled'),
};
