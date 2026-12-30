/** What a calendar is given and what it hands back. */

export type CalendarColor = 'blue' | 'green' | 'red' | 'yellow' | 'purple' | 'grey';

export type CalendarViewName = 'month' | 'week' | 'day' | 'agenda';

/**
 * A stretch of time where the user is: `YYYY-MM-DDTHH:mm`, the end not part of it. A whole day
 * runs from midnight to the next midnight.
 */
export interface CalendarRange {
    start: string;
    end: string;
    isAllDay: boolean;
}

export interface CalendarEntry extends CalendarRange {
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

/** The entries that touch the days `[from, to)`. */
export type CalendarSource = (from: string, to: string) => CalendarEntry[];
