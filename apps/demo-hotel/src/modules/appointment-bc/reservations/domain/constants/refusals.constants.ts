import type { CheckOutRefusal } from '../types/check-out-refusal.type.ts';

/** Every code a check-out is refused with, to know one that a server sends. */
export const CHECK_OUT_REFUSAL_CODES: Readonly<Record<CheckOutRefusal['code'], true>> = {
    NOT_CHECKED_IN: true,
};
