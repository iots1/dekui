import type { CheckInRefusal } from '../types/check-in-refusal.type.ts';
import type { CheckOutRefusal } from '../types/check-out-refusal.type.ts';

/** Every code a check-in is refused with, to know one that a server sends. */
export const CHECK_IN_REFUSAL_CODES: Readonly<
    Record<Exclude<CheckInRefusal, { room: string }>['code'], true>
> = {
    CHECK_IN_NOT_BOOKED: true,
    NOT_DUE: true,
    STAY_ENDED: true,
};

/** Those of a check-in whose words name the room. */
export const CHECK_IN_ROOM_REFUSAL_CODES: Readonly<
    Record<Extract<CheckInRefusal, { room: string }>['code'], true>
> = {
    ROOM_NOT_READY: true,
};

/** The same for a check-out. */
export const CHECK_OUT_REFUSAL_CODES: Readonly<Record<CheckOutRefusal['code'], true>> = {
    NOT_CHECKED_IN: true,
};
