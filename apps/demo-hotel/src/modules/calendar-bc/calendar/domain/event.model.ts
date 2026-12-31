/** Calendars and what stands on them. */
import {
    dayOf,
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
import { MOMENT_PATTERN } from './constants/moment.constants.ts';
import { SCOPES } from './constants/scope.constants.ts';
import type { IAttendee } from './interfaces/attendee.interface.ts';
import type { ICalendarEvent } from './interfaces/calendar-event.interface.ts';
import type { IEventDraft } from './interfaces/event-draft.interface.ts';
import type { ISeriesChange } from './interfaces/series-change.interface.ts';
import type { ISeriesRemoval } from './interfaces/series-removal.interface.ts';
import type { IShownOccurrence } from './interfaces/shown-occurrence.interface.ts';
import type { SeriesRefusal } from './types/series-refusal.type.ts';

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
export const dayShift = (from: string, to: string): number => daysBetween(dayOf(from), dayOf(to));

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

export const isEventDraft: Guard<IEventDraft> = guardOf<IEventDraft>({
    calendar_id: isText,
    title_th: isText,
    title_en: nullOr(isText),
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

/** Days are counted from these, so their shape is looked at. */
const isMoment = (value: unknown): value is string => isText(value) && MOMENT_PATTERN.test(value);

const isShownOccurrence: Guard<IShownOccurrence> = guardOf<IShownOccurrence>({
    original_starts_at: nullOr(isText),
    starts_at: isMoment,
    ends_at: isMoment,
    recurrence_rule: nullOr(isText),
});

export const isSeriesRemoval: Guard<ISeriesRemoval> = guardOf<ISeriesRemoval>({
    scope: keyOf(SCOPES),
    shown: isShownOccurrence,
});

export const isSeriesChange: Guard<ISeriesChange> = guardOf<ISeriesChange>({
    scope: keyOf(SCOPES),
    shown: isShownOccurrence,
    draft: isEventDraft,
});

export const isSeriesRefusal: Guard<SeriesRefusal> = guardOf<SeriesRefusal>({
    code: keyOf<SeriesRefusal['code']>({ EVENT_CHANGED: true }),
});
