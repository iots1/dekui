import type { IReservationDraft } from '../../domain/interfaces/reservation-draft.interface.ts';
import type { IReservation } from '../../domain/interfaces/reservation.interface.ts';

/** What saving the booking form asks. */
export interface IBookingSaveDeps {
    reservations: { create: (draft: IReservationDraft) => Promise<IReservation> };
    /** The stays that hold a room, which a new one may not overlap. */
    stays: IReservation[];
    today: string;
}
