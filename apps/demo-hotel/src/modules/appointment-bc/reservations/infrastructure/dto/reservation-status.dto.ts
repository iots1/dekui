import type { IReservation } from '../../domain/models/reservation.model.ts';

export interface IReservationStatusDTO extends Pick<IReservation, 'status'> {}
