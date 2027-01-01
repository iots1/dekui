import { guardOf, keyOf, type Guard } from '@dekui/desktop-shell';

import { CHECK_OUT_REFUSAL_CODES } from './constants/refusals.constants.ts';
import type { CheckOutRefusal } from './types/check-out-refusal.type.ts';

export const isCheckOutRefusal: Guard<CheckOutRefusal> = guardOf<CheckOutRefusal>({
    code: keyOf(CHECK_OUT_REFUSAL_CODES),
});
