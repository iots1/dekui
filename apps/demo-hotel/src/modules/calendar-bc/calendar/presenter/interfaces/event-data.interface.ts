import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { ICalendarEvent } from '../../domain/interfaces/calendar-event.interface.ts';
import type { ICalendarInfo } from '../../domain/interfaces/calendar-info.interface.ts';

export interface IEventData {
    events: ICalendarEvent[];
    calendars: ICalendarInfo[];
    rooms: IRoom[];
}
