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
