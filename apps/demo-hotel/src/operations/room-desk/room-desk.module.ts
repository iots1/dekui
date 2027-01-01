/** Gives the room plan its stays: property-bc with appointment-bc and guest-bc. */
import type { IAppModule } from '@dekui/desktop-shell';

import type { IRoomsNeeds } from '../../modules/property-bc/rooms/interfaces/rooms-needs.interface.ts';
import { RoomDeskOperationsService } from './infrastructure/room-desk-operations.service.ts';

const roomDesk: IAppModule = {
    id: 'room-desk',
    services: ({ services }): IRoomsNeeds => ({
        roomDesk: new RoomDeskOperationsService(
            services.rooms,
            services.reservations,
            services.guests,
        ),
    }),
};

export default roomDesk;
