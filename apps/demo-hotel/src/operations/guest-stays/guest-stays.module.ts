/** Gives the guests their stays: guest-bc with appointment-bc. */
import type { IAppModule } from '@dekui/desktop-shell';

import type { IGuestsNeeds } from '../../modules/guest-bc/guests/interfaces/guests-needs.interface.ts';
import { GuestStaysOperationsService } from './infrastructure/guest-stays-operations.service.ts';

const guestStays: IAppModule = {
    id: 'guest-stays',
    services: ({ services }): IGuestsNeeds => ({
        guestStays: new GuestStaysOperationsService(services.reservations),
    }),
};

export default guestStays;
