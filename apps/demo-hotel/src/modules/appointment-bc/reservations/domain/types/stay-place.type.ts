import type { IReservation } from '../models/reservation.model.ts';

/** Where and when a stay is, to be changed. */
export type StayPlace = Pick<IReservation, 'room_id' | 'arrival_date' | 'departure_date'>;
