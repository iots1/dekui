import type { IReservation } from '../../../../appointment-bc/reservations/domain/interfaces/reservation.interface.ts';
import type { IGuest } from '../../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IRoom } from '../../domain/interfaces/room.interface.ts';

export interface IRoomPlanData {
    rooms: IRoom[];
    stays: IReservation[];
    guests: IGuest[];
}
