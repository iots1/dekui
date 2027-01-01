/** The stays of a guest, for the pages of the guests: guest-bc does not know appointment-bc. */
import { RESERVATIONS_PERMISSIONS } from '../../../modules/appointment-bc/reservations/domain/constants/permissions.constants.ts';
import { RESERVATIONS_ROUTES } from '../../../modules/appointment-bc/reservations/domain/constants/routes.constants.ts';
import type { ReservationRepository } from '../../../modules/appointment-bc/reservations/infrastructure/repositories/reservation.repository.ts';
import type { IGuestStays } from '../../../modules/guest-bc/guests/interfaces/guest-stays.interface.ts';
import type { IPageLink } from '../../../shared/domain/interfaces/page-link.interface.ts';

export class GuestStaysOperationsService implements IGuestStays {
    readonly pagePermission: string = RESERVATIONS_PERMISSIONS.list;
    readonly #reservations: ReservationRepository;

    constructor(reservations: ReservationRepository) {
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
