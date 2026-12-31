/** The stays of a guest, for the pages of the guests: guest-bc does not know appointment-bc. */
import type { ReservationService } from '../../../modules/appointment-bc/reservations/api/reservation.service.ts';
import { RESERVATIONS_PERMISSIONS } from '../../../modules/appointment-bc/reservations/domain/constants/permissions.constants.ts';
import { RESERVATIONS_ROUTES } from '../../../modules/appointment-bc/reservations/domain/constants/routes.constants.ts';
import type { IGuestStays } from '../../../modules/guest-bc/guests/interfaces/guest-stays.interface.ts';
import type { IPageLink } from '../../../shared/domain/interfaces/page-link.interface.ts';

export class GuestStaysOperationsService implements IGuestStays {
    readonly pagePermission: string = RESERVATIONS_PERMISSIONS.list;
    readonly #reservations: ReservationService;

    constructor(reservations: ReservationService) {
        this.#reservations = reservations;
    }

    async hasAny(guestId: string): Promise<boolean> {
        const stays = await this.#reservations.findOfGuest(guestId);
        return stays.length > 0;
    }

    linkTo(guestId: string): IPageLink {
        return { route: RESERVATIONS_ROUTES.guest, params: { guest: guestId } };
    }
}
