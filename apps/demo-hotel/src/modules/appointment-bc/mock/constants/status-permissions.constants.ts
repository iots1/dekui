import { RESERVATIONS_PERMISSIONS } from '../../reservations/domain/constants/permissions.constants.ts';

/**
 * What writing each status of a stay needs. A status that is not here, nobody writes: a stay is
 * checked out by its action, which leaves the room for cleaning with it.
 */
export const STAY_STATUS_PERMISSIONS: ReadonlyMap<unknown, string> = new Map([
    ['CHECKED_IN', RESERVATIONS_PERMISSIONS.checkIn],
    ['CANCELLED', RESERVATIONS_PERMISSIONS.cancel],
]);
