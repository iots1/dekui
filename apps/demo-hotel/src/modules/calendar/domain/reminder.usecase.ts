/** Which reminders are due: from so long before an occurrence starts until it starts. */
import { addDays, addMinutes, dayOf, type LocalizedText } from '@dekui/desktop-shell';

import type { CalendarEvent } from './event.model.ts';
import { occurrencesOf } from './recurrence.usecase.ts';

/** The longest reminder the database takes, four weeks, in days. */
const FARTHEST_DAYS = 28;

export interface DueReminder {
    /** One for each reminder of each occurrence, so that it goes out once. */
    key: string;
    title: LocalizedText;
    starts_at: string;
}

export function dueReminders(events: CalendarEvent[], now: string): DueReminder[] {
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
