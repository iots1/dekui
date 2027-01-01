import type { ICalendarEvent } from '../models/calendar-event.model.ts';

export interface IOccurrence {
    /** The row that says what it is: the series, or the occurrence changed on its own. */
    event: ICalendarEvent;
    /** Stays the same while the occurrence does, however it is changed. */
    key: string;
    /** The series it belongs to, or null for an event that happens once. */
    series: ICalendarEvent | null;
    /** When the series would have it, or null for an event that happens once. */
    originalStart: string | null;
    starts_at: string;
    ends_at: string;
}
