/** What the room plan says about a room today. */
import type { Reservation } from '../../../appointment-bc/reservations/domain/reservation.model.ts';
import { t } from '../rooms.text.ts';
import type { Room } from './room.model.ts';

export type RoomState = 'ready' | 'arriving' | 'occupied' | 'cleaning' | 'maintenance';

export const ROOM_STATE_LABELS: Record<RoomState, string> = {
    ready: t('Ready'),
    arriving: t('Arriving'),
    occupied: t('Occupied'),
    cleaning: t('Cleaning'),
    maintenance: t('Maintenance'),
};

/** `stay` is the one the state comes from: who is in the room, or who is due today. */
export function roomState(
    room: Room,
    stays: Reservation[],
    today: string,
): { state: RoomState; stay?: Reservation } {
    const own = stays.filter((stay) => stay.room_id === room.id);
    const inside = own.find((stay) => stay.status === 'CHECKED_IN');
    if (inside !== undefined) return { state: 'occupied', stay: inside };
    const due = own.find(
        (s) => s.status === 'BOOKED' && s.arrival_date <= today && s.departure_date > today,
    );
    if (room.status !== 'READY') {
        const state = room.status === 'CLEANING' ? 'cleaning' : 'maintenance';
        return due === undefined ? { state } : { state, stay: due };
    }
    return due === undefined ? { state: 'ready' } : { state: 'arriving', stay: due };
}
