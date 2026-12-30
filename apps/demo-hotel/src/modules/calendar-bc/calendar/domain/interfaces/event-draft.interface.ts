import type { IAttendee } from './attendee.interface.ts';

/** What is written to the server. Moments are `YYYY-MM-DDTHH:mm` where the hotel is. */
export interface IEventDraft {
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
    attendees: IAttendee[] | null;
    reminder_minutes: number[] | null;
}
