import type { IReservation } from '../../../../appointment-bc/reservations/domain/models/reservation.model.ts';
import type { IGuestName } from '../../../../guest-bc/guests/domain/models/guest-name.model.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/models/room.model.ts';
import type { CalendarListRepository } from '../../infrastructure/repositories/calendar-list.repository.ts';
import type { EventRepository } from '../../infrastructure/repositories/event.repository.ts';

/** What reading the days of the calendar asks. */
export interface ICalendarReadServices {
    calendarLists: Pick<CalendarListRepository, 'findAll'>;
    calendar: Pick<EventRepository, 'findBetween'>;
    reservations: { findOverlapping: (from: string, to: string) => Promise<IReservation[]> };
    guests: { findNamesByIds: (ids: string[]) => Promise<IGuestName[]> };
    rooms: { findAll: () => Promise<IRoom[]> };
}
