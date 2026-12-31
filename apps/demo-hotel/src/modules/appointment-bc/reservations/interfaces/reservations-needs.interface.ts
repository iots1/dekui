import type { ICalendarViews } from './calendar-views.interface.ts';

/** Services this module uses and `src/operations/` provides. */
export interface IReservationsNeeds {
    calendarViews: ICalendarViews;
}
