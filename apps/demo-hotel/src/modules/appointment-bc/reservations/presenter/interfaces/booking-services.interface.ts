import type { IGuestName } from '../../../../guest-bc/guests/domain/interfaces/guest-name.interface.ts';
import type { ReservationService } from '../../api/reservation.service.ts';

/** What reading for the booking form asks. */
export interface IBookingServices {
    reservations: Pick<ReservationService, 'findHolding'>;
    guests: { findNamesByIds: (ids: string[]) => Promise<IGuestName[]> };
}
