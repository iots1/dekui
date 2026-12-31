/** Gives the guests their stays: guest-bc with appointment-bc. */
import type { IAppModule } from '@dekui/desktop-shell';

import { ReservationService } from '../../modules/appointment-bc/reservations/api/reservation.service.ts';
import type { IGuestsNeeds } from '../../modules/guest-bc/guests/interfaces/guests-needs.interface.ts';
import { GuestStaysOperationsService } from './api/guest-stays-operations.service.ts';

const guestStays: IAppModule = {
    id: 'guest-stays',
    services: (deps): IGuestsNeeds => ({
        guestStays: new GuestStaysOperationsService(new ReservationService(deps)),
    }),
};

export default guestStays;
