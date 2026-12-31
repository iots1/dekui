import type { IGuestName } from '../../../../guest-bc/guests/domain/interfaces/guest-name.interface.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { ReservationService } from '../../api/reservation.service.ts';

/** What reading the days of the room calendar asks. */
export interface IStayWindowServices {
    reservations: Pick<ReservationService, 'findOverlapping'>;
    guests: { findNamesByIds: (ids: string[]) => Promise<IGuestName[]> };
    rooms: { findAll: () => Promise<IRoom[]> };
}
