import type { ICalendarEntry } from '../interfaces/calendar-entry.interface.ts';

/** The entries that touch the days `[from, to)`. */
export type CalendarSource = (from: string, to: string) => ICalendarEntry[];
