import type { IPagedRows, IReadOptions } from '@dekui/desktop-shell';

import type { IGuestName } from '../../../../guest-bc/guests/domain/models/guest-name.model.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/models/room.model.ts';
import type { ReservationRepository } from '../../infrastructure/repositories/reservation.repository.ts';

/** What reading a page of the list asks. */
export interface IStayPageServices {
    reservations: Pick<
        ReservationRepository,
        'findListPage' | 'findListPageOfGuest' | 'findListPageOfRoom'
    >;
    guests: {
        findByName: (keyword: string, options?: IReadOptions) => Promise<IPagedRows<IGuestName>>;
        findNamesByIds: (ids: string[], options?: IReadOptions) => Promise<IGuestName[]>;
    };
    rooms: { findAll: (options?: IReadOptions) => Promise<IRoom[]> };
}
