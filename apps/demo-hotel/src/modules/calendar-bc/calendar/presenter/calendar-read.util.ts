/** What the calendar reads for some days: what is on them, and the guests of their stays. */
import type { ICalendarPageData } from './interfaces/calendar-page-data.interface.ts';
import type { ICalendarReadServices } from './interfaces/calendar-read-services.interface.ts';
import type { IDays } from './interfaces/days.interface.ts';

export async function readCalendarData(
    { from, to }: IDays,
    { calendarLists, calendar, reservations, guests, rooms }: ICalendarReadServices,
): Promise<ICalendarPageData> {
    const [calendars, events, stays, allRooms] = await Promise.all([
        calendarLists.findAll(),
        calendar.findBetween(from, to),
        reservations.findOverlapping(from, to),
        rooms.findAll(),
    ]);
    const shownGuests = await guests.findNamesByIds(stays.map(({ guest_id }) => guest_id));
    return { calendars, events, stays, guests: shownGuests, rooms: allRooms };
}
