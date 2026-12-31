import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { ReservationService } from '../../api/reservation.service.ts';

/** What a move of a stay is checked with. */
export interface IMoveContext {
    reservations: Pick<ReservationService, 'findById' | 'findHoldingRoom'>;
    /** The room the stay is moved to. */
    room: IRoom;
    today: string;
}
