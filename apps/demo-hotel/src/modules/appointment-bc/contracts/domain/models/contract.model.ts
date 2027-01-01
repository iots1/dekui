/**
 * A rental contract for a month or more, by the standard residential lease of the Office of the
 * Consumer Protection Board (see docs/design/hotel-schema.md).
 */
import { guardOf, isNumber, isText, keyOf, nullOr, type Guard } from '@dekui/desktop-shell';

import { STATUS_LABELS } from '../constants/status.constants.ts';
import type { IContractTerms } from '../interfaces/contract-terms.interface.ts';
import type { IEnding } from '../interfaces/ending.interface.ts';
import type { IParties } from '../interfaces/parties.interface.ts';
import type { ContractStatus } from '../types/contract-status.type.ts';
import type { Nullable } from '../types/nullable.type.ts';

/** Until it is signed and ended, what those write is null. */
export interface IContract extends IContractTerms, Nullable<IParties>, Nullable<IEnding> {
    id: string;
    contract_number: string;
    status: ContractStatus;
    signed_date: string | null;
    /** The stay that signing it booked. */
    reservation_id: string | null;
}

export const isContract: Guard<IContract> = guardOf<IContract>({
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
