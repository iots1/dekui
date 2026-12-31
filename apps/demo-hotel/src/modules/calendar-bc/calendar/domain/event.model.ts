/** Calendars and what stands on them. */
import {
    daysBetween,
    guardOf,
    isFlag,
    isLocalizedText,
    isNumber,
    isText,
    keyOf,
    listOf,
    nullOr,
    type Guard,
} from '@dekui/desktop-shell';

import { ANSWER_CODES } from './constants/answer.constants.ts';
import { EVENT_STATUSES } from './constants/event-status.constants.ts';
import type { IAttendee } from './interfaces/attendee.interface.ts';
import type { ICalendarEvent } from './interfaces/calendar-event.interface.ts';
import type { IEventDraft } from './interfaces/event-draft.interface.ts';

/** The columns of a row, without the id the server gives it. */
export const draftOf = (event: ICalendarEvent): IEventDraft => ({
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
export function attendeesOf(text: string, before: IAttendee[] | null = null): IAttendee[] {
    const names = text
        .split(/[\n,]/)
        .map((name) => name.trim())
        .filter((name) => name !== '');
    return [...new Set(names)].map((name) => ({
        name,
        response: before?.find((attendee) => attendee.name === name)?.response ?? 'NEEDS_ACTION',
    }));
}

/** How many days from one moment's day to another's. */
export const dayShift = (from: string, to: string): number =>
    daysBetween(from.slice(0, 10), to.slice(0, 10));

const isAttendee: Guard<IAttendee> = guardOf<IAttendee>({
    name: isText,
    response: keyOf(ANSWER_CODES),
});

export const isCalendarEvent: Guard<ICalendarEvent> = guardOf<ICalendarEvent>({
    id: isText,
    calendar_id: isText,
    title: isLocalizedText,
    description: nullOr(isText),
    location: nullOr(isText),
    room_id: nullOr(isText),
    is_all_day: isFlag,
    starts_at: isText,
    ends_at: isText,
    recurrence_rule: nullOr(isText),
    recurring_event_id: nullOr(isText),
    original_starts_at: nullOr(isText),
    status: keyOf(EVENT_STATUSES),
    attendees: nullOr(listOf(isAttendee)),
    reminder_minutes: nullOr(listOf(isNumber)),
});
