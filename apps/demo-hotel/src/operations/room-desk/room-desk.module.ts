/** Gives the room plan its stays: property-bc with appointment-bc and guest-bc. */
import type { IAppModule } from '@dekui/desktop-shell';

import { ReservationService } from '../../modules/appointment-bc/reservations/api/reservation.service.ts';
import { GuestService } from '../../modules/guest-bc/guests/api/guest.service.ts';
import { RoomService } from '../../modules/property-bc/rooms/api/room.service.ts';
import type { IRoomsNeeds } from '../../modules/property-bc/rooms/interfaces/rooms-needs.interface.ts';
import { RoomDeskOperationsService } from './api/room-desk-operations.service.ts';

const roomDesk: IAppModule = {
    id: 'room-desk',
    services: (deps): IRoomsNeeds => ({
        roomDesk: new RoomDeskOperationsService(
            new RoomService(deps),
            new ReservationService(deps),
            new GuestService(deps),
        ),
    }),
};

export default roomDesk;
