import type { CalendarColor } from '@dekui/desktop-shell';

export interface ICalendarItem {
    id: string;
    name: string;
    color: CalendarColor;
    isVisible: boolean;
}
