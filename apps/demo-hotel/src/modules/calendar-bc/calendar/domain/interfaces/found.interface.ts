import type { ICalendarEvent } from '../models/calendar-event.model.ts';

export interface IFound {
    event: ICalendarEvent;
    starts_at: string;
}
