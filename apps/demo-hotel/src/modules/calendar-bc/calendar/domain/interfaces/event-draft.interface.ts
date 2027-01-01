import type { ICalendarEvent } from '../models/calendar-event.model.ts';

/** An event to be written, before the server gives it an id. */
export interface IEventDraft extends Omit<ICalendarEvent, 'id'> {}
