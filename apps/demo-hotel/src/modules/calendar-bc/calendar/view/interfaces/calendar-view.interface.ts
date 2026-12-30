import type { ICalendar } from '@dekui/desktop-shell';

import type { ICalendarItem } from './calendar-item.interface.ts';

export interface ICalendarView {
    el: HTMLElement;
    calendar: ICalendar;
    /** Brings the title, the small month and the row of views up to date. */
    refresh: () => void;
    showCalendars: (items: ICalendarItem[]) => void;
    focusSearch: () => void;
}
