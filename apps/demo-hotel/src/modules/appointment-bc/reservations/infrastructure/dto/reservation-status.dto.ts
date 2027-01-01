import type { IReservation } from '../../domain/models/reservation.model.ts';

export interface IReservationStatusDto extends Pick<IReservation, 'status'> {}
