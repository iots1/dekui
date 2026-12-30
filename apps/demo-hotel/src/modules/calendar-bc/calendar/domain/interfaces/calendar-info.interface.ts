import type { CalendarColor, ILocalizedText } from '@dekui/desktop-shell';

export interface ICalendarInfo {
    id: string;
    code: string;
    name: ILocalizedText;
    color: CalendarColor;
    is_visible: boolean;
}
