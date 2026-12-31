import type { CalendarColor } from '../types/calendar-color.type.ts';

export interface IMenuItem {
    title: string;
    /** A mark of the colour a calendar has, before the title. */
    color?: CalendarColor;
    run: () => unknown;
}
