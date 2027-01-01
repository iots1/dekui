import {
    guardOf,
    isFlag,
    isLocalizedText,
    isText,
    keyOf,
    type CalendarColor,
    type Guard,
    type ILocalizedText,
} from '@dekui/desktop-shell';

import { CALENDAR_COLORS } from '../constants/calendar-color.constants.ts';

export interface ICalendarInfo {
    id: string;
    code: string;
    name: ILocalizedText;
    color: CalendarColor;
    is_visible: boolean;
}

export const isCalendarInfo: Guard<ICalendarInfo> = guardOf<ICalendarInfo>({
    id: isText,
    code: isText,
    name: isLocalizedText,
    color: keyOf(CALENDAR_COLORS),
    is_visible: isFlag,
});
