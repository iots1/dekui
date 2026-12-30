import type { IReservationDraft } from './reservation-draft.interface.ts';

export interface IReservation extends IReservationDraft {
    id: string;
}
