import type { CalendarListRepository } from '../infrastructure/repositories/calendar-list.repository.ts';
import type { EventRepository } from '../infrastructure/repositories/event.repository.ts';

export interface ICalendarServices {
    calendar: EventRepository;
    calendarLists: CalendarListRepository;
}
