import { RESERVATIONS_PERMISSIONS } from '../../reservations/domain/constants/permissions.constants.ts';

/** What writing each status of a stay needs. A status that is not here, nobody writes. */
export const STAY_STATUS_PERMISSIONS: ReadonlyMap<unknown, string> = new Map([
    ['CHECKED_IN', RESERVATIONS_PERMISSIONS.checkIn],
    ['CHECKED_OUT', RESERVATIONS_PERMISSIONS.checkOut],
    ['CANCELLED', RESERVATIONS_PERMISSIONS.cancel],
]);
