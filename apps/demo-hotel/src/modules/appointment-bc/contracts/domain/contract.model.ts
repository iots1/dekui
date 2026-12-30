/**
 * A rental contract for a month or more, and the rules of the standard residential lease of the
 * Office of the Consumer Protection Board (see docs/design/hotel-schema.md).
 */
import { addDays } from '@dekui/desktop-shell';

import { t } from '../contracts.text.ts';

export type ContractStatus = 'DRAFT' | 'SIGNED' | 'ENDED';

export const STATUS_LABELS: Record<ContractStatus, string> = {
    DRAFT: t('Draft'),
    SIGNED: t('Signed'),
    ENDED: t('Ended'),
};

/** What is agreed, and typed into the form. */
export interface ContractTerms {
    guest_id: string;
    room_id: string;
    /** ISO date. The contract runs `months` whole months from it. */
    start_date: string;
    months: number;
    monthly_rent: number;
    deposit_amount: number;
    advance_rent: number;
    payment_due_day: number;
}

export const termsOf = (contract: ContractTerms): ContractTerms => ({
    guest_id: contract.guest_id,
    room_id: contract.room_id,
    start_date: contract.start_date,
    months: contract.months,
    monthly_rent: contract.monthly_rent,
    deposit_amount: contract.deposit_amount,
    advance_rent: contract.advance_rent,
    payment_due_day: contract.payment_due_day,
});

/** The parties as they were when signing: a signed paper does not follow later edits. */
export interface Parties {
    lessor_name: string;
    lessor_address: string;
    lessor_phone: string;
    lessor_signatory: string;
    tenant_name: string;
    tenant_address: string;
    tenant_phone: string;
}

export type ContractDraft = ContractTerms & {
    contract_number: string;
    status: ContractStatus;
};

/** What signing writes: the draft, the frozen parties and the day. */
export type SignedContract = ContractDraft & Parties & { signed_date: string };

/** What ending writes, and what it came to. */
export interface Ending {
    ended_by: string;
    notice_date: string;
    move_out_date: string;
    damage_amount: number;
    unpaid_amount: number;
    prepaid_rent: number;
    deposit_refund: number;
    refund_due_date: string;
    tenant_owes: number;
}

export type Contract = ContractDraft & { [Field in keyof Parties]: string | null } & {
    [Field in keyof Ending]: Ending[Field] | null;
} & {
    id: string;
    signed_date: string | null;
    reservation_id: string | null;
};

/** Who lets the rooms. Made up: a fork writes its own here. */
export const LESSOR = {
    lessor_name: 'บริษัท บ้านพักตัวอย่าง จำกัด',
    lessor_address: '99 ถนนตัวอย่าง ตำบลตัวอย่าง อำเภอเมือง จังหวัดเชียงใหม่ 50000',
    lessor_phone: '053-000-000',
    lessor_signatory: 'นางสาวผู้จัดการ ตัวอย่าง',
} as const;

/** A lease over three years has to be registered, which this form does not cover. */
export const MAX_MONTHS = 36;
/** Deposit and rent paid in advance, together, in months of rent. */
const MAX_MONEY_UP_FRONT = 3;
/** A bill goes out on the 1st, at least three days before it is due. */
const DUE_DAYS = { first: 4, last: 28 } as const;

/** The same day some months later, or the month's last day when it has no such day. */
export function addMonths(iso: string, months: number): string {
    const date = new Date(`${iso}T00:00:00Z`);
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + months);
    const length = new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
    ).getUTCDate();
    date.setUTCDate(Math.min(day, length));
    return date.toISOString().slice(0, 10);
}

/** The day the room is free again, and the last day of the contract. */
export const departureOf = ({ start_date, months }: ContractTerms): string =>
    addMonths(start_date, months);
export const endDateOf = (terms: ContractTerms): string => addDays(departureOf(terms), -1);

export interface Problem {
    field: keyof ContractTerms;
    message: string;
}

/** What the law and the billing do not allow, of the values typed so far. */
export function checkTerms(terms: Partial<ContractTerms>): Problem[] {
    const { months, monthly_rent, deposit_amount, advance_rent, payment_due_day } = terms;
    const problems: Problem[] = [];
    const add = (field: keyof ContractTerms, message: string): void => {
        problems.push({ field, message });
    };
    if (months !== undefined && !(Number.isInteger(months) && months >= 1)) {
        add('months', t('A contract is at least one month'));
    } else if (months !== undefined && months > MAX_MONTHS) {
        add('months', t('A lease over 3 years must be registered'));
    }
    if (monthly_rent !== undefined && !(monthly_rent > 0)) {
        add('monthly_rent', t('The rent is more than zero'));
    }
    if (deposit_amount !== undefined && !(deposit_amount >= 0)) {
        add('deposit_amount', t('An amount cannot be below zero'));
    }
    if (advance_rent !== undefined && !(advance_rent >= 0)) {
        add('advance_rent', t('An amount cannot be below zero'));
    }
    if (
        monthly_rent !== undefined &&
        (deposit_amount ?? 0) + (advance_rent ?? 0) > MAX_MONEY_UP_FRONT * monthly_rent
    ) {
        add('deposit_amount', t('Deposit and advance rent are at most 3 months of rent'));
    }
    if (
        payment_due_day !== undefined &&
        !(
            Number.isInteger(payment_due_day) &&
            payment_due_day >= DUE_DAYS.first &&
            payment_due_day <= DUE_DAYS.last
        )
    ) {
        add('payment_due_day', t('The due day is from the 4th to the 28th'));
    }
    return problems;
}

/** L-2027-0001, counting on from the highest of that year. */
export function nextNumber(contracts: Pick<Contract, 'contract_number'>[], year: string): string {
    const prefix = `L-${year}-`;
    const highest = contracts
        .filter((c) => c.contract_number.startsWith(prefix))
        .reduce((max, c) => Math.max(max, Number(c.contract_number.slice(prefix.length))), 0);
    return `${prefix}${String(highest + 1).padStart(4, '0')}`;
}

export function searchContracts<Row extends { contract_number: string; who: string; room: string }>(
    rows: Row[],
    keyword = '',
): Row[] {
    const needle = keyword.trim().toLowerCase();
    return rows.filter((row) =>
        `${row.contract_number}\n${row.who}\n${row.room}`.toLowerCase().includes(needle),
    );
}
