import type { IRoom } from '../../../../property-bc/rooms/domain/models/room.model.ts';
import type { ICalendarEvent } from '../../domain/models/calendar-event.model.ts';
import type { ICalendarInfo } from '../../domain/models/calendar-info.model.ts';

export interface IEventData {
    events: ICalendarEvent[];
    calendars: ICalendarInfo[];
    rooms: IRoom[];
}
