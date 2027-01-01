import type { ReservationRepository } from '../infrastructure/repositories/reservation.repository.ts';

export interface IReservationsServices {
    reservations: ReservationRepository;
}
