/**
 * A stretch of time where the user is: `YYYY-MM-DDTHH:mm`, the end not part of it. A whole day
 * runs from midnight to the next midnight.
 */
export interface ICalendarRange {
    start: string;
    end: string;
    isAllDay: boolean;
}
