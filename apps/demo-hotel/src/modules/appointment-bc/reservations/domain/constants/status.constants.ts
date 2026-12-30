import { t } from '../../reservations.text.ts';
import type { ReservationStatus } from '../types/reservation-status.type.ts';

export const STATUS_LABELS: Record<ReservationStatus, string> = {
    BOOKED: t('Booked'),
    CHECKED_IN: t('Checked in'),
    CHECKED_OUT: t('Checked out'),
    CANCELLED: t('Cancelled'),
};
