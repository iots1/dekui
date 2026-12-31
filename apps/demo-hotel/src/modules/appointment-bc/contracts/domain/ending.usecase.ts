/**
 * Ending a signed contract: when the room is handed back, what happens to the deposit, and by when
 * money is due. Only damage and money owed come out of a deposit; it is never forfeited.
 */
import { addDays, daysBetween } from '@dekui/desktop-shell';

import type { Outcome } from '../../../../shared/domain/types/outcome.type.ts';
import {
    DEPOSIT_RETURN_DAYS,
    NOTICE_DAYS,
    PREPAID_REFUND_DAYS,
} from './constants/ending.constants.ts';
import { departureOf } from './contract.model.ts';
import type { IEndingInput } from './interfaces/ending-input.interface.ts';
import type { IEndingProblem } from './interfaces/ending-problem.interface.ts';
import type { IEnding } from './interfaces/ending.interface.ts';
import type { ISettlement } from './interfaces/settlement.interface.ts';
import type { Breach } from './types/breach.type.ts';
import type { Contract } from './types/contract.type.ts';
import type { EndedBy } from './types/ended-by.type.ts';
import type { EndingCode } from './types/ending-code.type.ts';
import type { EndingRefusal } from './types/ending-refusal.type.ts';

export const isEndedBy = (value: unknown): value is EndedBy =>
    value === 'TENANT' || value === 'LESSOR' || value === 'TERM';

export function settlementOf(contract: Contract, input: IEndingInput): ISettlement {
    const { move_out_date, notice_date, damage_amount, unpaid_amount, prepaid_rent } = input;
    const taken = damage_amount + unpaid_amount;
    return {
        deposit_refund: Math.max(0, contract.deposit_amount - taken),
        refund_due_date: addDays(
            move_out_date,
            damage_amount > 0 ? DEPOSIT_RETURN_DAYS.damaged : DEPOSIT_RETURN_DAYS.clean,
        ),
        tenant_owes: Math.max(0, taken - contract.deposit_amount),
        prepaid_rent,
        prepaid_due_date: addDays(notice_date, PREPAID_REFUND_DAYS),
        breaches: breachesOf(contract, input),
    };
}

/**
 * A tenant may leave early after half the term, with the notice in writing and nothing owed
 * (clause 13 of the contract).
 */
function breachesOf(contract: Contract, input: IEndingInput): Breach[] {
    const full = departureOf(contract);
    if (input.ended_by !== 'TENANT' || input.move_out_date >= full) return [];
    const lived = daysBetween(contract.start_date, input.move_out_date);
    const breaches: Breach[] = [];
    if (lived * 2 < daysBetween(contract.start_date, full)) {
        breaches.push({ code: 'UNDER_HALF_TERM' });
    }
    if (daysBetween(input.notice_date, input.move_out_date) < NOTICE_DAYS) {
        breaches.push({ code: 'SHORT_NOTICE', days: NOTICE_DAYS });
    }
    if (input.unpaid_amount > 0) breaches.push({ code: 'MONEY_OWED' });
    return breaches;
}

/** What cannot be true of the values typed so far. */
export function checkEnding(
    contract: Contract,
    input: Partial<IEndingInput>,
    today: string,
): IEndingProblem[] {
    const { notice_date, move_out_date } = input;
    const problems: IEndingProblem[] = [];
    const add = (field: keyof IEndingInput, code: EndingCode): void => {
        problems.push({ field, code });
    };
    if (notice_date !== undefined && notice_date > today) {
        add('notice_date', 'NOTICE_IN_FUTURE');
    }
    if (move_out_date !== undefined && move_out_date < contract.start_date) {
        add('move_out_date', 'ENDS_BEFORE_START');
    } else if (move_out_date !== undefined && move_out_date > departureOf(contract)) {
        add('move_out_date', 'ENDS_AFTER_TERM');
    } else if (
        move_out_date !== undefined &&
        notice_date !== undefined &&
        move_out_date < notice_date
    ) {
        add('move_out_date', 'ENDS_BEFORE_NOTICE');
    }
    if (
        input.ended_by === 'TERM' &&
        move_out_date !== undefined &&
        move_out_date < departureOf(contract)
    ) {
        add('move_out_date', 'TERM_NOT_OVER');
    }
    for (const field of ['damage_amount', 'unpaid_amount', 'prepaid_rent'] as const) {
        const amount = input[field];
        if (amount !== undefined && !(amount >= 0)) {
            add(field, 'NEGATIVE_AMOUNT');
        }
    }
    return problems;
}

/** The contract's last facts, or why it cannot end this way. */
export function endContract(
    contract: Contract,
    input: IEndingInput,
    today: string,
): Outcome<{ ending: IEnding; settlement: ISettlement }, EndingRefusal> {
    if (contract.status !== 'SIGNED') return { error: { code: 'NOT_SIGNED' } };
    const [problem] = checkEnding(contract, input, today);
    if (problem !== undefined) return { error: { code: problem.code } };
    const settlement = settlementOf(contract, input);
    const { deposit_refund, refund_due_date, tenant_owes } = settlement;
    return {
        result: { ending: { ...input, deposit_refund, refund_due_date, tenant_owes }, settlement },
    };
}
