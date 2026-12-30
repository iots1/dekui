/** Calendars and what stands on them. */
import { daysBetween, type CalendarColor, type LocalizedText } from '@dekui/desktop-shell';

export type Answer = 'NEEDS_ACTION' | 'ACCEPTED' | 'TENTATIVE' | 'DECLINED';

export interface Attendee {
    name: string;
    response: Answer;
}

/** The calendar with this code holds no events: the stays of the hotel are drawn as its own. */
export const STAYS_CODE = 'STAYS';

export interface CalendarInfo {
    id: string;
    code: string;
    name: LocalizedText;
    color: CalendarColor;
    is_visible: boolean;
}

/** What is written to the server. Moments are `YYYY-MM-DDTHH:mm` where the hotel is. */
export interface EventDraft {
    calendar_id: string;
    title_th: string;
    title_en: string | null;
    description: string | null;
    location: string | null;
    room_id: string | null;
    is_all_day: boolean;
    starts_at: string;
    /** Not part of it: a whole day ends at the next midnight. */
    ends_at: string;
    /** RFC 5545, without `RRULE:`. A series is one row. */
    recurrence_rule: string | null;
    /** Set on an occurrence that was changed or cancelled on its own. */
    recurring_event_id: string | null;
    original_starts_at: string | null;
    status: 'CONFIRMED' | 'CANCELLED';
    attendees: Attendee[] | null;
    reminder_minutes: number[] | null;
}

export interface CalendarEvent extends Omit<EventDraft, 'title_th' | 'title_en'> {
    id: string;
    title: LocalizedText;
}

/** The columns of a row, without the id the server gives it. */
export const draftOf = (event: CalendarEvent): EventDraft => ({
    calendar_id: event.calendar_id,
    title_th: event.title.th ?? event.title.en ?? '',
    title_en: event.title.en,
    description: event.description,
    location: event.location,
    room_id: event.room_id,
    is_all_day: event.is_all_day,
    starts_at: event.starts_at,
    ends_at: event.ends_at,
    recurrence_rule: event.recurrence_rule,
    recurring_event_id: event.recurring_event_id,
    original_starts_at: event.original_starts_at,
    status: event.status,
    attendees: event.attendees,
    reminder_minutes: event.reminder_minutes,
});

/** One line for each name, keeping the answer of those who were already there. */
export function attendeesOf(text: string, before: Attendee[] | null = null): Attendee[] {
    const names = text
        .split(/[\n,]/)
        .map((name) => name.trim())
        .filter((name) => name !== '');
    return [...new Set(names)].map((name) => ({
        name,
        response: before?.find((a) => a.name === name)?.response ?? 'NEEDS_ACTION',
    }));
}

/** How many days from one moment's day to another's. */
export const dayShift = (from: string, to: string): number =>
    daysBetween(from.slice(0, 10), to.slice(0, 10));
