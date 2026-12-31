/** Which actions on a room a user is offered. No view, so a test can call it. */
import { ROOMS_PERMISSIONS } from '../domain/constants/permissions.constants.ts';
import type { IRoomToday } from '../domain/interfaces/room-today.interface.ts';
import type { IRoomDeskPermissions } from '../interfaces/room-desk-permissions.interface.ts';
import type { RoomAction } from './types/room-action.type.ts';

/** `isAllowed` is the one of the page: what it leaves out, the server would refuse. */
export function offeredRoomActions(
    { room, stay }: Pick<IRoomToday, 'room' | 'stay'>,
    desk: IRoomDeskPermissions,
    isAllowed: (permission: string) => boolean,
): RoomAction[] {
    // What the room allows now, and who may do it, in the order of the menu.
    const actions: [RoomAction, boolean, string][] = [
        ['check-in', stay === 'DUE', desk.checkIn],
        ['check-out', stay === 'IN_HOUSE', desk.checkOut],
        ['mark-ready', room.status !== 'READY', ROOMS_PERMISSIONS.markReady],
        ['mark-for-cleaning', room.status !== 'CLEANING', ROOMS_PERMISSIONS.markForCleaning],
        [
            'close-for-maintenance',
            room.status !== 'MAINTENANCE' && stay === null,
            ROOMS_PERMISSIONS.closeForMaintenance,
        ],
        ['stays', true, desk.staysPage],
    ];
    return actions
        .filter(([, isPossible, permission]) => isPossible && isAllowed(permission))
        .map(([action]) => action);
}
