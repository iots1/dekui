/** Why the server refused an action of a stay: each refusal with what its words need. */
import { guardOf, isText, keyOf, type Guard } from '@dekui/desktop-shell';

import {
    CHECK_IN_REFUSAL_CODES,
    CHECK_IN_ROOM_REFUSAL_CODES,
    CHECK_OUT_REFUSAL_CODES,
} from './constants/refusals.constants.ts';
import type { CheckInRefusal } from './types/check-in-refusal.type.ts';
import type { CheckOutRefusal } from './types/check-out-refusal.type.ts';

const isPlainCheckInRefusal = guardOf<Exclude<CheckInRefusal, { room: string }>>({
    code: keyOf(CHECK_IN_REFUSAL_CODES),
});

const isRoomCheckInRefusal = guardOf<Extract<CheckInRefusal, { room: string }>>({
    code: keyOf(CHECK_IN_ROOM_REFUSAL_CODES),
    room: isText,
});

export const isCheckInRefusal = (value: unknown): value is CheckInRefusal =>
    isPlainCheckInRefusal(value) || isRoomCheckInRefusal(value);

export const isCheckOutRefusal: Guard<CheckOutRefusal> = guardOf<CheckOutRefusal>({
    code: keyOf(CHECK_OUT_REFUSAL_CODES),
});

export const isStayActionRefusal = (value: unknown): value is CheckInRefusal | CheckOutRefusal =>
    isCheckInRefusal(value) || isCheckOutRefusal(value);
