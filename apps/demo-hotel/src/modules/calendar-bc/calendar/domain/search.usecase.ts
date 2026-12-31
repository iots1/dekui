/** Finding an event by what was written in it, and where it next stands. */

import type { ICalendarEvent } from './interfaces/calendar-event.interface.ts';
import type { IFound } from './interfaces/found.interface.ts';
import { nextStartOf } from './recurrence.usecase.ts';

/** Events that happen once, and series: not the single changes of a series. Soonest first. */
export function findEvents(events: ICalendarEvent[], keyword: string, today: string): IFound[] {
    const wanted = keyword.trim().toLowerCase();
    const words = (event: ICalendarEvent): string =>
        [
            event.title.th,
            event.title.en,
            event.location,
            event.description,
            ...(event.attendees ?? []).map(({ name }) => name),
        ]
            .join(' ')
            .toLowerCase();
    return events
        .filter((event) => event.recurring_event_id === null && words(event).includes(wanted))
        .map((event) => ({ event, starts_at: nextStartOf(event, today) }))
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}
