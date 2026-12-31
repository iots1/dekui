/** A check-out as it is written, from the room plan and from the reservations alike. */
import type { Outcome } from '../../../../shared/domain/types/outcome.type.ts';
import type { IRoom } from '../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { ICheckOutWriters } from './interfaces/check-out-writers.interface.ts';
import type { IReservation } from './interfaces/reservation.interface.ts';
import type { StayStillIn } from './types/stay-still-in.type.ts';

/** -> the room as it was written. Takes what `checkOut` answered. */
export async function writeCheckOut(
    { stay, room }: { stay: IReservation; room: IRoom },
    { reservations, rooms }: ICheckOutWriters,
): Promise<Outcome<IRoom, StayStillIn>> {
    // A server does both in one transaction.
    // The room first: if the stay then fails, checking out again puts both right, and no room that
    // was slept in is left as ready.
    const written = await rooms.setStatus(room.id, room.status);
    try {
        await reservations.setStatus(stay.id, stay.status);
    } catch (error) {
        return { error: { code: 'STAY_STILL_IN', room: room.number, cause: error } };
    }
    return { result: written };
}
