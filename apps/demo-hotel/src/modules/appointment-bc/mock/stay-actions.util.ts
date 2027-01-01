/** What the pretend server does to a stay in one request, deciding by the rows as they stand. */
import { todayIso } from '@dekui/desktop-shell';
import type { IMockActionRequest, IMockRefusal, IMockTables } from '@dekui/desktop-shell/mock';

import { isRoom } from '../../property-bc/rooms/domain/models/room.model.ts';
import { isReservation } from '../reservations/domain/models/reservation.model.ts';
import { checkIn, checkOut } from '../reservations/domain/usecases/stay.usecase.ts';

export async function checkInStay(
    { id }: IMockActionRequest,
    tables: IMockTables,
): Promise<IMockRefusal | null> {
    const stay = await tables.findOne('reservations', id, isReservation);
    const room = await tables.findOne('rooms', stay.room_id, isRoom);
    const { result, error } = checkIn(stay, room, todayIso());
    if (error !== undefined) return error;
    await tables.update('reservations', stay.id, { status: result.status });
    return null;
}

export async function checkOutStay(
    { id }: IMockActionRequest,
    tables: IMockTables,
): Promise<IMockRefusal | null> {
    const stay = await tables.findOne('reservations', id, isReservation);
    const room = await tables.findOne('rooms', stay.room_id, isRoom);
    const { result, error } = checkOut(stay, room);
    if (error !== undefined) return error;
    await tables.update('reservations', stay.id, { status: result.stay.status });
    await tables.update('rooms', room.id, { status: result.room.status });
    return null;
}
