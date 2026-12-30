import type { CalendarColor } from '../types/calendar-color.type.ts';
import type { ICalendarRange } from './calendar-range.interface.ts';

export interface ICalendarEntry extends ICalendarRange {
    id: string;
    title: string;
    color: CalendarColor;
    /** A place or a name, after the title. */
    detail?: string;
    canMove?: boolean;
    canResize?: boolean;
    /** Drawn faintly, such as what was declined. */
    isFaded?: boolean;
}
