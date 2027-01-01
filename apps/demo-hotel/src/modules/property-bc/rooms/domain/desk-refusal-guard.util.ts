import { guardOf, isText, keyOf } from '@dekui/desktop-shell';

import { DESK_REFUSAL_NAMES_ROOM } from './constants/desk-refusals.constants.ts';
import type { DeskRefusal } from './types/desk-refusal.type.ts';

const isDeskCode = guardOf<{ code: DeskRefusal['code'] }>({
    code: keyOf(DESK_REFUSAL_NAMES_ROOM),
});

export const isDeskRefusal = (value: unknown): value is DeskRefusal =>
    isDeskCode(value) &&
    (!DESK_REFUSAL_NAMES_ROOM[value.code] || ('room' in value && isText(value.room)));
