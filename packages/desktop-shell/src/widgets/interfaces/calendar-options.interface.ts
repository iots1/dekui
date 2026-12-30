import type { CalendarViewName } from '../types/calendar-view-name.type.ts';
import type { ICalendarEntry } from './calendar-entry.interface.ts';
import type { ICalendarRange } from './calendar-range.interface.ts';

export interface ICalendarOptions {
    label: string;
    view?: CalendarViewName;
    /** Enter or a click on an entry. */
    onOpen: (entry: ICalendarEntry) => void;
    /** Enter, a double click or a drag over free time. */
    onCreate: (range: ICalendarRange) => void;
    /** An entry was moved or lengthened. Refuse by showing the old entries again. */
    onChange?: (entry: ICalendarEntry, to: ICalendarRange) => void;
    /** The view or the cursor's day changed. */
    onDay?: () => void;
}
