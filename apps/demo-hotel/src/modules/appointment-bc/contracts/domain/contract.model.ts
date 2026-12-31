/**
 * A rental contract for a month or more, and the rules of the standard residential lease of the
 * Office of the Consumer Protection Board (see docs/design/hotel-schema.md).
 */
import {
    addDays,
    addMonths,
    guardOf,
    isNumber,
    isText,
    keyOf,
    nullOr,
    type Guard,
} from '@dekui/desktop-shell';

import { STATUS_LABELS } from './constants/status.constants.ts';
import { MAX_MONEY_UP_FRONT, MAX_MONTHS, PAYMENT_DUE_DAYS } from './constants/terms.constants.ts';
import type { IContractProblem } from './interfaces/contract-problem.interface.ts';
import type { IContractTerms } from './interfaces/contract-terms.interface.ts';
import type { Contract } from './types/contract.type.ts';
import type { TermsCode } from './types/terms-code.type.ts';

export const termsOf = (contract: IContractTerms): IContractTerms => ({
    guest_id: contract.guest_id,
    room_id: contract.room_id,
    start_date: contract.start_date,
    months: contract.months,
    monthly_rent: contract.monthly_rent,
    deposit_amount: contract.deposit_amount,
    advance_rent: contract.advance_rent,
    payment_due_day: contract.payment_due_day,
});

/** Are all the terms there? A field of the form that is empty is null. */
export const isContractTerms = (terms: Partial<IContractTerms>): terms is IContractTerms =>
    typeof terms.guest_id === 'string' &&
    typeof terms.room_id === 'string' &&
    typeof terms.start_date === 'string' &&
    typeof terms.months === 'number' &&
    typeof terms.monthly_rent === 'number' &&
    typeof terms.deposit_amount === 'number' &&
    typeof terms.advance_rent === 'number' &&
    typeof terms.payment_due_day === 'number';

/** The day the room is free again, and the last day of the contract. */
export const departureOf = ({ start_date, months }: IContractTerms): string =>
    addMonths(start_date, months);
export const endDateOf = (terms: IContractTerms): string => addDays(departureOf(terms), -1);

/** What the law and the billing do not allow, of the values typed so far. */
export function checkTerms(terms: Partial<IContractTerms>): IContractProblem[] {
    const { months, monthly_rent, deposit_amount, advance_rent, payment_due_day } = terms;
    const problems: IContractProblem[] = [];
    const add = (field: keyof IContractTerms, code: TermsCode): void => {
        problems.push({ field, code });
    };
    if (months !== undefined && !(Number.isInteger(months) && months >= 1)) {
        add('months', 'UNDER_ONE_MONTH');
    } else if (months !== undefined && months > MAX_MONTHS) {
        add('months', 'LEASE_NEEDS_REGISTRATION');
    }
    if (monthly_rent !== undefined && !(monthly_rent > 0)) {
        add('monthly_rent', 'NO_RENT');
    }
    if (deposit_amount !== undefined && !(deposit_amount >= 0)) {
        add('deposit_amount', 'NEGATIVE_AMOUNT');
    }
    if (advance_rent !== undefined && !(advance_rent >= 0)) {
        add('advance_rent', 'NEGATIVE_AMOUNT');
    }
    if (
        monthly_rent !== undefined &&
        (deposit_amount ?? 0) + (advance_rent ?? 0) > MAX_MONEY_UP_FRONT * monthly_rent
    ) {
        add('deposit_amount', 'TOO_MUCH_UP_FRONT');
    }
    if (
        payment_due_day !== undefined &&
        !(
            Number.isInteger(payment_due_day) &&
            payment_due_day >= PAYMENT_DUE_DAYS.first &&
            payment_due_day <= PAYMENT_DUE_DAYS.last
        )
    ) {
        add('payment_due_day', 'DUE_DAY_OUT_OF_RANGE');
    }
    return problems;
}

/** What every contract number of a year starts with. */
export const numberPrefixOf = (year: string): string => `L-${year}-`;

/** L-2027-0001, counting on from the highest of that year. */
export function nextNumber(contracts: Pick<Contract, 'contract_number'>[], year: string): string {
    const prefix = numberPrefixOf(year);
    const highest = contracts
        .filter(({ contract_number }) => contract_number.startsWith(prefix))
        .reduce(
            (max, { contract_number }) =>
                Math.max(max, Number(contract_number.slice(prefix.length))),
            0,
        );
    return `${prefix}${String(highest + 1).padStart(4, '0')}`;
}

export function searchContracts<
    Row extends { contract_number: string; tenant: string; room: string },
>(rows: Row[], keyword = ''): Row[] {
    const needle = keyword.trim().toLowerCase();
    return rows.filter((row) =>
        `${row.contract_number}\n${row.tenant}\n${row.room}`.toLowerCase().includes(needle),
    );
}

/** Until it is signed and ended, what those write is null. */
export const isContract: Guard<Contract> = guardOf<Contract>({
    id: isText,
    contract_number: isText,
    status: keyOf(STATUS_LABELS),
    guest_id: isText,
    room_id: isText,
    start_date: isText,
    months: isNumber,
    monthly_rent: isNumber,
    deposit_amount: isNumber,
    advance_rent: isNumber,
    payment_due_day: isNumber,
    signed_date: nullOr(isText),
    reservation_id: nullOr(isText),
    lessor_name: nullOr(isText),
    lessor_address: nullOr(isText),
    lessor_phone: nullOr(isText),
    lessor_signatory: nullOr(isText),
    tenant_name: nullOr(isText),
    tenant_address: nullOr(isText),
    tenant_phone: nullOr(isText),
    ended_by: nullOr(isText),
    notice_date: nullOr(isText),
    move_out_date: nullOr(isText),
    damage_amount: nullOr(isNumber),
    unpaid_amount: nullOr(isNumber),
    prepaid_rent: nullOr(isNumber),
    deposit_refund: nullOr(isNumber),
    refund_due_date: nullOr(isText),
    tenant_owes: nullOr(isNumber),
});
