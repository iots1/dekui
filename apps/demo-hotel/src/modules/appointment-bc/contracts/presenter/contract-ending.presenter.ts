/** Ending a signed contract: ask, show what it comes to, then free the room and keep the facts. */
import { formatDate, joinFacts, todayIso, type IPageContext } from '@dekui/desktop-shell';

import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import type { IRoom } from '../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import { holdsRoom } from '../../reservations/domain/reservation.model.ts';
import { cancel, reschedule } from '../../reservations/domain/stay.usecase.ts';
import { t } from '../contracts.text.ts';
import { formatAmount } from '../domain/baht.util.ts';
import { ENDED_BY_LABELS } from '../domain/constants/ending.constants.ts';
import { departureOf } from '../domain/contract.model.ts';
import { checkEnding, endContract, isEndedBy } from '../domain/ending.usecase.ts';
import type { IEndingInput } from '../domain/interfaces/ending-input.interface.ts';
import type { ISettlement } from '../domain/interfaces/settlement.interface.ts';
import type { Contract } from '../domain/types/contract.type.ts';
import { askEnding } from '../view/components/contract-ending.component.ts';
import { ENDING_TEXTS } from './constants/refusal-texts.constants.ts';
import { breachTextOf, stayChangeTextOf } from './refusal-text.util.ts';

function summaryOf(settlement: ISettlement): string {
    const lines = [
        t('Return {amount} of the deposit by {date}', {
            amount: formatAmount(settlement.deposit_refund),
            date: formatDate(settlement.refund_due_date),
        }),
    ];
    if (settlement.tenant_owes > 0) {
        lines.push(
            t('The tenant still owes {amount}', { amount: formatAmount(settlement.tenant_owes) }),
        );
    }
    if (settlement.prepaid_rent > 0) {
        lines.push(
            t('Return {amount} of rent paid ahead by {date}', {
                amount: formatAmount(settlement.prepaid_rent),
                date: formatDate(settlement.prepaid_due_date),
            }),
        );
    }
    if (settlement.breaches.length > 0) {
        const why = settlement.breaches.map(breachTextOf).join(', ');
        lines.push(t('The tenant had no right to leave early: {why}', { why }));
    }
    return joinFacts(lines);
}

/** The stay the contract booked now ends on the day the room is handed back. */
async function freeRoom(
    ctx: IPageContext,
    { reservation_id }: Contract,
    room: IRoom,
    moveOut: string,
): Promise<string | null> {
    const { reservations } = ctx.services;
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
    const outcome = reschedule(stay, place, { stays, room, today: todayIso() });
    if (outcome.error !== undefined) return stayChangeTextOf(outcome.error);
    await reservations.reschedule(stay.id, outcome.result);
    return null;
}

/** -> true when the contract was ended. */
export async function endSigned(
    ctx: IPageContext,
    contract: Contract,
    room: IRoom,
): Promise<boolean> {
    const today = todayIso();
    const values = await askEnding({
        values: {
            ended_by: 'TENANT',
            notice_date: today,
            move_out_date: departureOf(contract),
            damage_amount: 0,
            unpaid_amount: 0,
            prepaid_rent: 0,
        },
        reasons: Object.entries(ENDED_BY_LABELS).map(([value, label]) => ({ value, label })),
        check: (typed) =>
            checkEnding(contract, typed, today).map(({ field, code }) => ({
                field,
                message: ENDING_TEXTS[code],
            })),
    });
    const { ended_by, notice_date, move_out_date } = values ?? {};
    if (!isEndedBy(ended_by) || notice_date === undefined || move_out_date === undefined) {
        return false;
    }
    const input: IEndingInput = {
        ended_by,
        notice_date,
        move_out_date,
        damage_amount: values?.damage_amount ?? 0,
        unpaid_amount: values?.unpaid_amount ?? 0,
        prepaid_rent: values?.prepaid_rent ?? 0,
    };
    const outcome = endContract(contract, input, today);
    if (outcome.error !== undefined) {
        ctx.toast(ENDING_TEXTS[outcome.error.code], 'error');
        return false;
    }
    const isConfirmed = await ctx.dialog({
        title: t('End this contract?'),
        body: summaryOf(outcome.result.settlement),
        actions: [
            { label: t('End the contract'), value: true, key: KEYS.yes },
            { label: t('Not yet'), value: null, key: KEYS.back, isPrimary: true },
        ],
    });
    if (isConfirmed !== true) return false;
    // A server does both in one transaction.
    const refused = await freeRoom(ctx, contract, room, input.move_out_date);
    if (refused !== null) {
        ctx.toast(refused, 'error');
        return false;
    }
    await ctx.services.contracts.end(contract.id, outcome.result.ending);
    ctx.toast(t('Contract ended'), 'success');
    return true;
}
