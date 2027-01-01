import {
    guardOf,
    isFlag,
    isLocalizedText,
    isNumber,
    isText,
    keyOf,
    listOf,
    nullOr,
    type Guard,
    type ILocalizedText,
} from '@dekui/desktop-shell';

import { EVENT_STATUSES } from '../constants/event-status.constants.ts';
import type { EventStatus } from '../types/event-status.type.ts';
import { isAttendee, type IAttendee } from './attendee.model.ts';

/** Something on a calendar. Moments are `YYYY-MM-DDTHH:mm` where the hotel is. */
export interface ICalendarEvent {
    id: string;
    calendar_id: string;
    title: ILocalizedText;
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
    status: EventStatus;
    attendees: IAttendee[] | null;
    reminder_minutes: number[] | null;
}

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
