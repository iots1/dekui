/** Ending a signed contract: the form, and what it comes to before it is done. */
import { formatDate, joinFacts, todayIso, type IPageContext } from '@dekui/desktop-shell';

import { readAgainOnRefusal } from '../../../../shared/presenter/page-data.util.ts';
import { KEYS } from '../../../../shared/view/constants/keys.constants.ts';
import type { IRoom } from '../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import { t } from '../contracts.text.ts';
import { formatAmount } from '../domain/baht.util.ts';
import { ENDED_BY_LABELS } from '../domain/constants/ending.constants.ts';
import { departureOf } from '../domain/contract.model.ts';
import { checkEnding } from '../domain/ending.usecase.ts';
import type { ISettlement } from '../domain/interfaces/settlement.interface.ts';
import type { Contract } from '../domain/types/contract.type.ts';
import { askEnding } from '../view/components/contract-ending.component.ts';
import { ENDING_TEXTS } from './constants/refusal-texts.constants.ts';
import { createEndingSave } from './ending-save.util.ts';
import { breachTextOf } from './refusal-text.util.ts';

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

/** -> true when the contract was ended. */
export async function endSigned(
    ctx: IPageContext,
    { contract, room }: { contract: Contract; room: IRoom },
    reload: () => Promise<void>,
): Promise<boolean> {
    const today = todayIso();
    const { reservations, contracts } = ctx.services;
    const confirm = async (settlement: ISettlement): Promise<boolean> => {
        const isConfirmed = await ctx.dialog({
            title: t('End this contract?'),
            body: summaryOf(settlement),
            actions: [
                { label: t('End the contract'), value: true, key: KEYS.yes },
                { label: t('Not yet'), value: null, key: KEYS.back, isPrimary: true },
            ],
        });
        return isConfirmed === true;
    };
    const deps = { contract, room, today, reservations, contracts, confirm };
    const ended = await askEnding(
        {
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
        },
        readAgainOnRefusal(createEndingSave(deps), reload),
    );
    if (ended === null) return false;
    ctx.toast(t('Contract ended'), 'success');
    return true;
}
