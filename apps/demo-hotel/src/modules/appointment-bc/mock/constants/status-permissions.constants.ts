import { RESERVATIONS_PERMISSIONS } from '../../reservations/domain/constants/permissions.constants.ts';

/**
 * What writing each status of a stay needs. A status that is not here, nobody writes: a stay is
 * checked in and out by its actions, which ask the rule of the rows as they are now.
 */
export const STAY_STATUS_PERMISSIONS: ReadonlyMap<unknown, string> = new Map([
    ['CANCELLED', RESERVATIONS_PERMISSIONS.cancel],
]);
