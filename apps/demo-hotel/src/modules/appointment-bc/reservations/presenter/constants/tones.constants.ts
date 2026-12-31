import type { ITimelineBar } from '@dekui/desktop-shell';

import type { ReservationStatus } from '../../domain/types/reservation-status.type.ts';

/** A cancelled stay holds no room, so it is not drawn. */
export const STAY_TONES: Readonly<Record<ReservationStatus, ITimelineBar['tone'] | null>> = {
    BOOKED: 'accent',
    CHECKED_IN: 'primary',
    CHECKED_OUT: 'muted',
    CANCELLED: null,
};
