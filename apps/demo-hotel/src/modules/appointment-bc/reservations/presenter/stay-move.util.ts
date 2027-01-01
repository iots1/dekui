/**
 * Whether a stay may be moved, from what the server holds now: the calendar has read only the
 * days it shows, and a stay may be moved off them.
 */
import type { Outcome } from '../../../../shared/domain/types/outcome.type.ts';
import type { IReservation } from '../domain/models/reservation.model.ts';
import type { RescheduleRefusal } from '../domain/types/reschedule-refusal.type.ts';
import type { StayPlace } from '../domain/types/stay-place.type.ts';
import { reschedule } from '../domain/usecases/stay.usecase.ts';
import type { IMoveContext } from './interfaces/move-context.interface.ts';

/** -> undefined when there is no such stay any more. */
export async function checkMove(
    id: string,
    place: StayPlace,
    { reservations, room, today }: IMoveContext,
): Promise<Outcome<IReservation, RescheduleRefusal> | undefined> {
    const [stay, stays] = await Promise.all([
        reservations.findById(id),
        reservations.findHoldingRoom(place.room_id),
    ]);
    return stay === undefined ? undefined : reschedule(stay, place, { stays, room, today });
}
