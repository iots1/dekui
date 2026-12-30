import type { CalendarColor, LocalizedText } from '@dekui/desktop-shell';

export interface ICalendarInfo {
    id: string;
    code: string;
    name: LocalizedText;
    color: CalendarColor;
    is_visible: boolean;
}
