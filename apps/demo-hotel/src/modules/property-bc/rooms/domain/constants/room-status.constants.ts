import type { RoomStatus } from '../types/room-status.type.ts';

/** Every stored status of a room. */
export const ROOM_STATUSES: Readonly<Record<RoomStatus, true>> = {
    READY: true,
    CLEANING: true,
    MAINTENANCE: true,
};
