import type { IReservation } from '../../domain/models/reservation.model.ts';

/** Another room or other nights, and nothing else: the server asks another permission for a status. */
export interface IStayPlaceDTO extends Pick<
    IReservation,
    'room_id' | 'arrival_date' | 'departure_date'
> {}
