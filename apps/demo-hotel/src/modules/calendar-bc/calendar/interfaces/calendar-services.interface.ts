import type { CalendarListService } from '../api/calendar-list.service.ts';
import type { EventService } from '../api/event.service.ts';

export interface ICalendarServices {
    calendar: EventService;
    calendarLists: CalendarListService;
}
