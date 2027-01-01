import type { IGuestName } from '../../../../guest-bc/guests/domain/models/guest-name.model.ts';
import type { ReservationRepository } from '../../infrastructure/repositories/reservation.repository.ts';

/** What reading for the booking form asks. */
export interface IBookingServices {
    reservations: Pick<ReservationRepository, 'findHolding'>;
    guests: { findNamesByIds: (ids: string[]) => Promise<IGuestName[]> };
}
