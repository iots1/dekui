import type { IGuest } from '../../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { ReservationService } from '../../api/reservation.service.ts';

/** What reading the days of the room calendar asks. */
export interface IStayWindowServices {
    reservations: Pick<ReservationService, 'findOverlapping'>;
    guests: { findByIds: (ids: string[]) => Promise<IGuest[]> };
    rooms: { findAll: () => Promise<IRoom[]> };
}
