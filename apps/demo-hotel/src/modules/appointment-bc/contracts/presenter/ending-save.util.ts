/** The `save` of the form that ends a contract: ask again, then free the room and keep the facts. */
import type { FormSave } from '@dekui/desktop-shell';

import { holdsRoom } from '../../reservations/domain/reservation.model.ts';
import { cancel, reschedule } from '../../reservations/domain/stay.usecase.ts';
import { endContract, isEndedBy } from '../domain/ending.usecase.ts';
import type { IEndingInput } from '../domain/interfaces/ending-input.interface.ts';
import type { Contract } from '../domain/types/contract.type.ts';
import { ENDING_TEXTS } from './constants/refusal-texts.constants.ts';
import type { IEndingSaveDeps } from './interfaces/ending-save-deps.interface.ts';
import { stayChangeTextOf } from './refusal-text.util.ts';

/** The stay the contract booked now ends on the day the room is handed back. -> why it cannot. */
async function freeRoom(
    { contract, room, today, reservations }: IEndingSaveDeps,
    moveOut: string,
): Promise<string | null> {
    const { reservation_id } = contract;
    if (reservation_id === null) return null;
    const stay = await reservations.findById(reservation_id);
    // Checked out or cancelled already: the room is free.
    if (stay === undefined || !holdsRoom(stay)) return null;
    if (moveOut <= stay.arrival_date) {
        const outcome = cancel(stay);
        if (outcome.error !== undefined) return stayChangeTextOf(outcome.error);
        await reservations.setStatus(stay.id, outcome.result.status);
        return null;
    }
    if (moveOut >= stay.departure_date) return null;
    const place = {
        room_id: stay.room_id,
        arrival_date: stay.arrival_date,
        departure_date: moveOut,
    };
    const stays = await reservations.findHoldingRoom(stay.room_id);
    const outcome = reschedule(stay, place, { stays, room, today });
    if (outcome.error !== undefined) return stayChangeTextOf(outcome.error);
    await reservations.reschedule(stay.id, outcome.result);
    return null;
}

/** Every field is asked for; what the dialog left out of the amounts is nothing. */
function inputOf(values: Partial<IEndingInput>): IEndingInput | null {
    const { ended_by, notice_date, move_out_date } = values;
    if (!isEndedBy(ended_by) || notice_date === undefined || move_out_date === undefined) {
        return null;
    }
    return {
        ended_by,
        notice_date,
        move_out_date,
        damage_amount: values.damage_amount ?? 0,
        unpaid_amount: values.unpaid_amount ?? 0,
        prepaid_rent: values.prepaid_rent ?? 0,
    };
}

export function createEndingSave(deps: IEndingSaveDeps): FormSave<IEndingInput, Contract> {
    const { contract, today, contracts, confirm } = deps;
    return async (values) => {
        const input = inputOf(values);
        if (input === null) return null;
        const outcome = endContract(contract, input, today);
        if (outcome.error !== undefined) throw new Error(ENDING_TEXTS[outcome.error.code]);
        if (!(await confirm(outcome.result.settlement))) return null;
        // A server does both in one transaction.
        const refused = await freeRoom(deps, input.move_out_date);
        if (refused !== null) throw new Error(refused);
        return contracts.end(contract.id, outcome.result.ending);
    };
}
