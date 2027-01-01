import type { IReservation } from '../../../../appointment-bc/reservations/domain/models/reservation.model.ts';
import type { IGuestName } from '../../../../guest-bc/guests/domain/models/guest-name.model.ts';
import type { IEventData } from './event-data.interface.ts';

export interface ICalendarPageData extends IEventData {
    stays: IReservation[];
    guests: IGuestName[];
}
