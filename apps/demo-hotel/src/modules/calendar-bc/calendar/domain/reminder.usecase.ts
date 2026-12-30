/** Which reminders are due: from so long before an occurrence starts until it starts. */
import { addDays, addMinutes, dayOf } from '@dekui/desktop-shell';

import type { ICalendarEvent } from './interfaces/calendar-event.interface.ts';
import type { IDueReminder } from './interfaces/due-reminder.interface.ts';
import { occurrencesOf } from './recurrence.usecase.ts';

/** The longest reminder the database takes, four weeks, in days. */
const FARTHEST_DAYS = 28;

export function dueReminders(events: ICalendarEvent[], now: string): IDueReminder[] {
    const today = dayOf(now);
    return occurrencesOf(events, today, addDays(today, FARTHEST_DAYS + 1)).flatMap(
        ({ event, key, starts_at }) =>
            (event.reminder_minutes ?? [])
                .filter((minutes) => addMinutes(starts_at, -minutes) <= now && now <= starts_at)
                .map((minutes) => ({
                    key: `${key}#${minutes}`,
                    title: event.title,
                    starts_at,
                })),
    );
}
