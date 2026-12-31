import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { RoomStatus } from '../../../../property-bc/rooms/domain/types/room-status.type.ts';
import type { ReservationStatus } from '../types/reservation-status.type.ts';

/** What a check-out writes through. */
export interface ICheckOutWriters {
    reservations: { setStatus: (id: string, status: ReservationStatus) => Promise<unknown> };
    rooms: { setStatus: (id: string, status: RoomStatus) => Promise<IRoom> };
}
