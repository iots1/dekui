import type { IGuestName } from '../../../../guest-bc/guests/domain/models/guest-name.model.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/models/room.model.ts';
import type { IReservation } from '../../domain/models/reservation.model.ts';

export interface IStayData {
    stays: IReservation[];
    guests: Map<string, IGuestName>;
    rooms: Map<string, IRoom>;
}
