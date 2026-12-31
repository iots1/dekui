import type { ContractEndRefusal } from '../types/contract-end-refusal.type.ts';
import type { SigningRefusal } from '../types/signing-refusal.type.ts';

/** Every code signing is refused with, to know one that a server sends, and if it names a room. */
export const SIGNING_REFUSAL_NAMES_ROOM: Readonly<Record<SigningRefusal['code'], boolean>> = {
    ALREADY_SIGNED: false,
    PAPER_CHANGED: false,
    UNDER_ONE_MONTH: false,
    LEASE_NEEDS_REGISTRATION: false,
    NO_RENT: false,
    NEGATIVE_AMOUNT: false,
    TOO_MUCH_UP_FRONT: false,
    DUE_DAY_OUT_OF_RANGE: false,
    NO_TENANT_ADDRESS: false,
    START_PASSED: false,
    ROOM_CLOSED: true,
    ROOM_TAKEN: true,
};

/** The same for ending a contract. */
export const CONTRACT_END_REFUSAL_NAMES_ROOM: Readonly<
    Record<ContractEndRefusal['code'], boolean>
> = {
    NOT_SIGNED: false,
    NOTICE_IN_FUTURE: false,
    ENDS_BEFORE_START: false,
    ENDS_AFTER_TERM: false,
    ENDS_BEFORE_NOTICE: false,
    TERM_NOT_OVER: false,
    NEGATIVE_AMOUNT: false,
    CANCEL_NOT_BOOKED: false,
    STAY_CLOSED: false,
    ROOM_AND_ARRIVAL_FIXED: false,
    DEPARTURE_PASSED: false,
    ARRIVAL_PASSED: false,
    NO_NIGHT: false,
    ROOM_TAKEN: false,
    ROOM_CLOSED: true,
};
