import type { IReservation } from '../models/reservation.model.ts';

/** A stay to be written, before the server gives it an id. */
export interface IReservationDraft extends Omit<IReservation, 'id'> {}
