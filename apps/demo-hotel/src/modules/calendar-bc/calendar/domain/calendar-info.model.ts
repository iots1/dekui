import { guardOf, isFlag, isLocalizedText, isText, keyOf, type Guard } from '@dekui/desktop-shell';

import { CALENDAR_COLORS } from './constants/calendar-color.constants.ts';
import type { ICalendarInfo } from './interfaces/calendar-info.interface.ts';

export const isCalendarInfo: Guard<ICalendarInfo> = guardOf<ICalendarInfo>({
    id: isText,
    code: isText,
    name: isLocalizedText,
    color: keyOf(CALENDAR_COLORS),
    is_visible: isFlag,
});
