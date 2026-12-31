import type { ICalendarEntry } from '@dekui/desktop-shell';

import type { IReservation } from '../../../../appointment-bc/reservations/domain/interfaces/reservation.interface.ts';
import type { IOccurrence } from '../../domain/interfaces/occurrence.interface.ts';

export interface ICalendarEntries {
    entries: ICalendarEntry[];
    /** What an entry of an event stands for. */
    occurrencesByEntryId: Map<string, IOccurrence>;
    /** What an entry of a stay stands for. */
    staysByEntryId: Map<string, IReservation>;
}
