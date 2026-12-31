/** What the calendar page shows, made from what it has read. No view, so a test can call it. */
import {
    addDays,
    atOf,
    dayOf,
    formatDate,
    joinFacts,
    localized,
    type CalendarColor,
    type ICalendarEntry,
    type ILookupItem,
} from '@dekui/desktop-shell';

import { STATUS_LABELS } from '../../../appointment-bc/reservations/domain/constants/status.constants.ts';
import type { IReservation } from '../../../appointment-bc/reservations/domain/interfaces/reservation.interface.ts';
import type { IGuestName } from '../../../guest-bc/guests/domain/interfaces/guest-name.interface.ts';
import type { IRoom } from '../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import { t } from '../calendar.text.ts';
import type { ICalendarEvent } from '../domain/interfaces/calendar-event.interface.ts';
import type { ICalendarInfo } from '../domain/interfaces/calendar-info.interface.ts';
import type { IOccurrence } from '../domain/interfaces/occurrence.interface.ts';
import { occurrencesOf } from '../domain/recurrence.usecase.ts';
import { findEvents } from '../domain/search.usecase.ts';
import type { ICalendarItem } from '../view/interfaces/calendar-item.interface.ts';
import { STAYS_CODE } from './constants/stays.constants.ts';
import type { ICalendarEntries } from './interfaces/calendar-entries.interface.ts';
import type { ICalendarPageData } from './interfaces/calendar-page-data.interface.ts';
import type { ISearchPick } from './interfaces/search-pick.interface.ts';

export const guestNameOf = (guests: IGuestName[], guestId: string): string =>
    localized(guests.find(({ id }) => id === guestId)?.name);

const roomNumberOf = (rooms: IRoom[], roomId: string): string =>
    rooms.find(({ id }) => id === roomId)?.number ?? '?';

export const stayTitleOf = (
    { guests, rooms }: Pick<ICalendarPageData, 'guests' | 'rooms'>,
    stay: IReservation,
): string =>
    joinFacts([
        t('Room {room}', { room: roomNumberOf(rooms, stay.room_id) }),
        guestNameOf(guests, stay.guest_id),
    ]);

function eventEntryOf(
    { event, key, starts_at, ends_at }: IOccurrence,
    color: CalendarColor,
    rooms: IRoom[],
): ICalendarEntry {
    const attendees = event.attendees ?? [];
    const locationFacts = [
        event.location ?? '',
        event.room_id === null
            ? ''
            : t('Room {room}', { room: roomNumberOf(rooms, event.room_id) }),
    ].filter((fact) => fact !== '');
    return {
        id: key,
        title: localized(event.title),
        ...(locationFacts.length === 0 ? {} : { detail: joinFacts(locationFacts) }),
        color,
        start: starts_at,
        end: ends_at,
        isAllDay: event.is_all_day,
        canMove: true,
        canResize: true,
        isFaded: attendees.length > 0 && attendees.every(({ response }) => response === 'DECLINED'),
    };
}

/** The events of the calendars that are shown, and the stays when their calendar is. */
export function calendarEntriesOf(
    data: ICalendarPageData,
    from: string,
    to: string,
): ICalendarEntries {
    const visibleCalendars = new Map(
        data.calendars
            .filter(({ is_visible }) => is_visible)
            .map((calendar) => [calendar.id, calendar]),
    );
    const occurrencesByEntryId = new Map<string, IOccurrence>();
    const staysByEntryId = new Map<string, IReservation>();
    const entries = occurrencesOf(data.events, from, to).flatMap((occurrence): ICalendarEntry[] => {
        const calendar = visibleCalendars.get(occurrence.event.calendar_id);
        if (calendar === undefined) return [];
        occurrencesByEntryId.set(occurrence.key, occurrence);
        return [eventEntryOf(occurrence, calendar.color, data.rooms)];
    });
    const stayCalendar = [...visibleCalendars.values()].find(({ code }) => code === STAYS_CODE);
    if (stayCalendar === undefined) return { entries, occurrencesByEntryId, staysByEntryId };
    const staysInRange = data.stays.filter(
        (stay) =>
            stay.status !== 'CANCELLED' && stay.arrival_date < to && stay.departure_date > from,
    );
    for (const stay of staysInRange) {
        const entryId = `stay:${stay.id}`;
        staysByEntryId.set(entryId, stay);
        entries.push({
            id: entryId,
            title: stayTitleOf(data, stay),
            detail: STATUS_LABELS[stay.status],
            color: stayCalendar.color,
            start: atOf(stay.arrival_date),
            end: atOf(stay.departure_date),
            isAllDay: true,
        });
    }
    return { entries, occurrencesByEntryId, staysByEntryId };
}

export const calendarItemsOf = (calendars: ICalendarInfo[]): ICalendarItem[] =>
    calendars.map((calendar) => ({
        id: calendar.id,
        name: localized(calendar.name),
        color: calendar.color,
        isVisible: calendar.is_visible,
    }));

/** What the search box offers for a keyword. The id of each is what `searchPickOf` reads. */
export function searchOptionsOf(
    events: ICalendarEvent[],
    keyword: string,
    today: string,
): ILookupItem[] {
    return findEvents(events, keyword, today).map(({ event, starts_at }) => ({
        id: `${event.id}@${starts_at}`,
        label: joinFacts(
            [localized(event.title), formatDate(starts_at), event.location].filter(
                (fact): fact is string => fact !== null && fact !== '',
            ),
        ),
    }));
}

export function searchPickOf(events: ICalendarEvent[], value: string): ISearchPick {
    const [eventId = '', starts_at = ''] = value.split('@');
    const day = dayOf(starts_at);
    const found = occurrencesOf(events, day, addDays(day, 1)).find(
        ({ event }) => event.id === eventId,
    );
    return { day, entryId: found?.key };
}
