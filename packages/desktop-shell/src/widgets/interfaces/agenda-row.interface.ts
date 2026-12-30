import type { ICalendarEntry } from './calendar-entry.interface.ts';

export interface IAgendaRow {
    day: string;
    entry: ICalendarEntry;
}
