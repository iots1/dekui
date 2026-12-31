import type { IReservation } from '../../../../appointment-bc/reservations/domain/interfaces/reservation.interface.ts';
import type { IGuestName } from '../../../../guest-bc/guests/domain/interfaces/guest-name.interface.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { CalendarListService } from '../../api/calendar-list.service.ts';
import type { EventService } from '../../api/event.service.ts';

/** What reading the days of the calendar asks. */
export interface ICalendarReadServices {
    calendarLists: Pick<CalendarListService, 'findAll'>;
    calendar: Pick<EventService, 'findBetween'>;
    reservations: { findOverlapping: (from: string, to: string) => Promise<IReservation[]> };
    guests: { findNamesByIds: (ids: string[]) => Promise<IGuestName[]> };
    rooms: { findAll: () => Promise<IRoom[]> };
}
