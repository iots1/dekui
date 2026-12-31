import { ROOMS_PERMISSIONS } from '../../rooms/domain/constants/permissions.constants.ts';

/** What writing each status of a room needs. A status that is not here, nobody writes. */
export const ROOM_STATUS_PERMISSIONS: ReadonlyMap<unknown, string> = new Map([
    ['READY', ROOMS_PERMISSIONS.markReady],
    ['CLEANING', ROOMS_PERMISSIONS.markForCleaning],
    ['MAINTENANCE', ROOMS_PERMISSIONS.closeForMaintenance],
]);
