import type { IGuest } from '../../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IReservation } from '../../domain/interfaces/reservation.interface.ts';

/** What the booking form is opened with. */
export interface IBookingChoices {
    /** The stays that keep a room, on whichever nights: the form offers any night. */
    holdingStays: IReservation[];
    /** The guest the form starts with. */
    guest: IGuest | undefined;
}
