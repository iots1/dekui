import type { IGuest } from '../../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { ReservationService } from '../../api/reservation.service.ts';

/** What reading for the booking form asks. */
export interface IBookingServices {
    reservations: Pick<ReservationService, 'findHolding'>;
    guests: { findByIds: (ids: string[]) => Promise<IGuest[]> };
}
