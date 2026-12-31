/** What the pretend server does to a contract in one request, deciding by the rows as they stand. */
import {
    todayIso,
    type IMockActionRequest,
    type IMockRefusal,
    type IMockTables,
} from '@dekui/desktop-shell';

import { isGuest } from '../../guest-bc/guests/domain/guest.model.ts';
import { isRoom } from '../../property-bc/rooms/domain/room.model.ts';
import { isContract } from '../contracts/domain/contract.model.ts';
import { isContractPaper, sign } from '../contracts/domain/signing.usecase.ts';
import { isReservation } from '../reservations/domain/reservation.model.ts';

/** Books the room and freezes the contract, which then names that stay. */
export async function signContract(
    { id, bodyAs }: IMockActionRequest,
    tables: IMockTables,
): Promise<IMockRefusal | null> {
    const shown = bodyAs(isContractPaper);
    const contract = await tables.findOne('contracts', id, isContract);
    const guest = await tables.findOne('guests', contract.guest_id, isGuest);
    const room = await tables.findOne('rooms', contract.room_id, isRoom);
    const stays = await tables.findAll('reservations', isReservation);
    const { result, error } = sign(contract, { guest, room, stays, today: todayIso(), shown });
    if (error !== undefined) return error;
    const reservation_id = await tables.create('reservations', result.stay);
    await tables.update('contracts', id, { ...result.contract, reservation_id });
    return null;
}
