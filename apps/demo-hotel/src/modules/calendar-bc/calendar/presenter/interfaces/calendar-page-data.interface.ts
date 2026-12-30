import type { IReservation } from '../../../../appointment-bc/reservations/domain/interfaces/reservation.interface.ts';
import type { IGuest } from '../../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IEventData } from './event-data.interface.ts';

export interface ICalendarPageData extends IEventData {
    stays: IReservation[];
    guests: IGuest[];
}
