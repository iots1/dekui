import type { IGuestName } from '../../../../guest-bc/guests/domain/models/guest-name.model.ts';
import type { IReservation } from '../../domain/models/reservation.model.ts';

/** What the booking form is opened with. */
export interface IBookingChoices {
    /** The stays that keep a room, on whichever nights: the form offers any night. */
    holdingStays: IReservation[];
    /** The guest the form starts with. */
    guest: IGuestName | undefined;
}
