/**
 * Which rows the occurrences of some days are worked out from, beyond those that stand on the
 * days: what `occurrencesOf` needs, so that it answers as it would from every row.
 */
import { minutesBetween } from '@dekui/desktop-shell';

import type { ICalendarEvent } from './interfaces/calendar-event.interface.ts';

/**
 * The longest of these, in minutes: an occurrence of one that starts no longer than that before
 * the first day still reaches into it.
 */
export const longestOf = (events: ICalendarEvent[]): number =>
    events.reduce(
        (longest, { starts_at, ends_at }) => Math.max(longest, minutesBetween(starts_at, ends_at)),
        0,
    );

/** The series that a stand-in names and that is not among these: without it, it is not shown. */
export function missingSeriesIds(events: ICalendarEvent[]): string[] {
    const held = new Set(events.map(({ id }) => id));
    const named = events.flatMap(({ recurring_event_id }) => recurring_event_id ?? []);
    return [...new Set(named)].filter((id) => !held.has(id));
}

/** Each row once, in the order they came. */
export const onceEach = (events: ICalendarEvent[]): ICalendarEvent[] => [
    ...new Map(events.map((event) => [event.id, event])).values(),
];
