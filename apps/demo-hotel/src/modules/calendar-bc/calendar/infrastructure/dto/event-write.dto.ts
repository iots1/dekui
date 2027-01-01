import type { ICalendarEvent } from '../../domain/models/calendar-event.model.ts';

/** An event as the server takes it: a column for each language. */
export interface IEventWriteDTO extends Omit<ICalendarEvent, 'id' | 'title'> {
    title_th: string;
    title_en: string | null;
}
