import type { ICalendarEvent } from './calendar-event.interface.ts';

export interface IFound {
    event: ICalendarEvent;
    starts_at: string;
}
