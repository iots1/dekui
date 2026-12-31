/** What the room plan says about a room today. */

import type { IReservation } from '../../../modules/appointment-bc/reservations/domain/interfaces/reservation.interface.ts';
import type { IRoom } from '../../../modules/property-bc/rooms/domain/interfaces/room.interface.ts';
import type { RoomState } from '../../../modules/property-bc/rooms/domain/types/room-state.type.ts';

/** `stay` is the one the state comes from: who is in the room, or who is due today. */
export function roomState(
    room: IRoom,
    stays: IReservation[],
    today: string,
): { state: RoomState; stay?: IReservation } {
    const own = stays.filter((stay) => stay.room_id === room.id);
    const inside = own.find((stay) => stay.status === 'CHECKED_IN');
    if (inside !== undefined) return { state: 'occupied', stay: inside };
    const due = own.find(
        (stay) =>
            stay.status === 'BOOKED' && stay.arrival_date <= today && stay.departure_date > today,
    );
    if (room.status !== 'READY') {
        const state = room.status === 'CLEANING' ? 'cleaning' : 'maintenance';
        return due === undefined ? { state } : { state, stay: due };
    }
    return due === undefined ? { state: 'ready' } : { state: 'arriving', stay: due };
}
