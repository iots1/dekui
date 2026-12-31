import type { IGuestName } from '../../../../guest-bc/guests/domain/interfaces/guest-name.interface.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { IReservation } from '../../domain/interfaces/reservation.interface.ts';

export interface IStayData {
    stays: IReservation[];
    guests: Map<string, IGuestName>;
    rooms: Map<string, IRoom>;
}
