import type { IRoom } from '../../../../property-bc/rooms/domain/models/room.model.ts';
import type { ReservationRepository } from '../../infrastructure/repositories/reservation.repository.ts';

/** What a move of a stay is checked with. */
export interface IMoveContext {
    reservations: Pick<ReservationRepository, 'findById' | 'findHoldingRoom'>;
    /** The room the stay is moved to. */
    room: IRoom;
    today: string;
}
