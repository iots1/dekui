/** What the pretend server does to a contract in one request, deciding by the rows as they stand. */
import { todayIso } from '@dekui/desktop-shell';
import type { IMockActionRequest, IMockRefusal, IMockTables } from '@dekui/desktop-shell/mock';

import { isGuest } from '../../guest-bc/guests/domain/models/guest.model.ts';
import { isRoom } from '../../property-bc/rooms/domain/models/room.model.ts';
import { isContract } from '../contracts/domain/models/contract.model.ts';
import {
    endContract,
    freedStayOf,
    isEndingInput,
} from '../contracts/domain/usecases/ending.usecase.ts';
import { isContractPaper, sign } from '../contracts/domain/usecases/signing.usecase.ts';
import { isReservation } from '../reservations/domain/models/reservation.model.ts';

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

/** Ends the contract, and cancels or cuts short the stay that signing it booked. */
export async function endSignedContract(
    { id, bodyAs }: IMockActionRequest,
    tables: IMockTables,
): Promise<IMockRefusal | null> {
    const input = bodyAs(isEndingInput);
    const contract = await tables.findOne('contracts', id, isContract);
    const today = todayIso();
    const { result, error } = endContract(contract, input, today);
    if (error !== undefined) return error;
    const stays = await tables.findAll('reservations', isReservation);
    const stay = stays.find((other) => other.id === contract.reservation_id);
    if (stay !== undefined) {
        const room = await tables.findOne('rooms', stay.room_id, isRoom);
        const freed = freedStayOf(stay, input.move_out_date, { stays, room, today });
        if (freed.error !== undefined) return freed.error;
        if (freed.result !== null) {
            const { status, departure_date } = freed.result;
            await tables.update('reservations', stay.id, { status, departure_date });
        }
    }
    await tables.update('contracts', id, { ...result.ending, status: 'ENDED' });
    return null;
}
