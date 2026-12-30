/**
 * Ending a signed contract: when the room is handed back, what happens to the deposit, and by when
 * money is due. Only damage and money owed come out of a deposit; it is never forfeited.
 */
import { addDays, daysBetween } from '@dekui/desktop-shell';

import { t } from '../contracts.text.ts';
import { departureOf, type Contract, type Ending } from './contract.model.ts';

export type EndedBy = 'TENANT' | 'LESSOR' | 'TERM';

export const ENDED_BY_LABELS: Record<EndedBy, string> = {
    TENANT: t('The tenant leaves'),
    LESSOR: t('The lessor ends it'),
    TERM: t('The term is over'),
};

export const isEndedBy = (value: unknown): value is EndedBy =>
    value === 'TENANT' || value === 'LESSOR' || value === 'TERM';

/** What is typed when a contract ends. */
export interface EndingInput {
    ended_by: EndedBy;
    /** The day the other side was told. */
    notice_date: string;
    /** The day the room is handed back; the room is free from then. */
    move_out_date: string;
    damage_amount: number;
    unpaid_amount: number;
    /** Rent paid ahead for days that will not be lived in. */
    prepaid_rent: number;
}

/** Days the deposit may take to come back, without and with damage taken from it. */
const RETURN_DAYS = { clean: 7, damaged: 14 } as const;
const PREPAID_DAYS = 7;
/** The notice the standard contract asks of a tenant. */
const NOTICE_DAYS = 30;

export interface Settlement {
    deposit_refund: number;
    refund_due_date: string;
    /** What the deposit did not cover. */
    tenant_owes: number;
    prepaid_rent: number;
    prepaid_due_date: string;
    /** Why the tenant had no right to leave early; empty when they had, or did not leave early. */
    breaches: string[];
}

export function settlementOf(contract: Contract, input: EndingInput): Settlement {
    const { move_out_date, notice_date, damage_amount, unpaid_amount, prepaid_rent } = input;
    const taken = damage_amount + unpaid_amount;
    return {
        deposit_refund: Math.max(0, contract.deposit_amount - taken),
        refund_due_date: addDays(
            move_out_date,
            damage_amount > 0 ? RETURN_DAYS.damaged : RETURN_DAYS.clean,
        ),
        tenant_owes: Math.max(0, taken - contract.deposit_amount),
        prepaid_rent,
        prepaid_due_date: addDays(notice_date, PREPAID_DAYS),
        breaches: breachesOf(contract, input),
    };
}

/**
 * A tenant may leave early after half the term, with the notice in writing and nothing owed
 * (clause 13 of the contract).
 */
function breachesOf(contract: Contract, input: EndingInput): string[] {
    const full = departureOf(contract);
    if (input.ended_by !== 'TENANT' || input.move_out_date >= full) return [];
    const lived = daysBetween(contract.start_date, input.move_out_date);
    const breaches: string[] = [];
    if (lived * 2 < daysBetween(contract.start_date, full)) {
        breaches.push(t('Less than half the term has passed'));
    }
    if (daysBetween(input.notice_date, input.move_out_date) < NOTICE_DAYS) {
        breaches.push(t('The notice is shorter than {days} days', { days: NOTICE_DAYS }));
    }
    if (input.unpaid_amount > 0) breaches.push(t('Money is still owed'));
    return breaches;
}

export interface Problem {
    field: keyof EndingInput;
    message: string;
}

/** What cannot be true of the values typed so far. */
export function checkEnding(
    contract: Contract,
    input: Partial<EndingInput>,
    today: string,
): Problem[] {
    const { notice_date, move_out_date } = input;
    const problems: Problem[] = [];
    const add = (field: keyof EndingInput, message: string): void => {
        problems.push({ field, message });
    };
    if (notice_date !== undefined && notice_date > today) {
        add('notice_date', t('Notice cannot be dated after today'));
    }
    if (move_out_date !== undefined && move_out_date < contract.start_date) {
        add('move_out_date', t('The contract has not started by then'));
    } else if (move_out_date !== undefined && move_out_date > departureOf(contract)) {
        add('move_out_date', t('Staying past the term is a renewal, not an ending'));
    } else if (
        move_out_date !== undefined &&
        notice_date !== undefined &&
        move_out_date < notice_date
    ) {
        add('move_out_date', t('The room is handed back on or after the day of the notice'));
    }
    if (
        input.ended_by === 'TERM' &&
        move_out_date !== undefined &&
        move_out_date < departureOf(contract)
    ) {
        add('move_out_date', t('The term is not over by then'));
    }
    for (const field of ['damage_amount', 'unpaid_amount', 'prepaid_rent'] as const) {
        const amount = input[field];
        if (amount !== undefined && !(amount >= 0)) {
            add(field, t('An amount cannot be below zero'));
        }
    }
    return problems;
}

export type EndingOutcome =
    | { result: { ending: Ending; settlement: Settlement }; error?: undefined }
    | { result?: undefined; error: string };

/** The contract's last facts, or why it cannot end this way. */
export function endContract(contract: Contract, input: EndingInput, today: string): EndingOutcome {
    if (contract.status !== 'SIGNED') return { error: t('Only a signed contract can be ended') };
    const [problem] = checkEnding(contract, input, today);
    if (problem !== undefined) return { error: problem.message };
    const settlement = settlementOf(contract, input);
    const { deposit_refund, refund_due_date, tenant_owes } = settlement;
    return {
        result: { ending: { ...input, deposit_refund, refund_due_date, tenant_owes }, settlement },
    };
}
