import type { IGuestName } from '../../../../guest-bc/guests/domain/models/guest-name.model.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/models/room.model.ts';
import type { ReservationRepository } from '../../infrastructure/repositories/reservation.repository.ts';

/** What reading the days of the room calendar asks. */
export interface IStayWindowServices {
    reservations: Pick<ReservationRepository, 'findOverlapping'>;
    guests: { findNamesByIds: (ids: string[]) => Promise<IGuestName[]> };
    rooms: { findAll: () => Promise<IRoom[]> };
}
