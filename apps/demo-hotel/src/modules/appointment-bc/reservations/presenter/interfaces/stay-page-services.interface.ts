import type { IPagedRows } from '@dekui/desktop-shell';

import type { IGuest } from '../../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { ReservationService } from '../../api/reservation.service.ts';

/** What reading a page of the list asks. */
export interface IStayPageServices {
    reservations: Pick<
        ReservationService,
        'findListPage' | 'findListPageOfGuest' | 'findListPageOfRoom'
    >;
    guests: {
        findByName: (keyword: string) => Promise<IPagedRows<IGuest>>;
        findByIds: (ids: string[]) => Promise<IGuest[]>;
    };
    rooms: { findAll: () => Promise<IRoom[]> };
}
