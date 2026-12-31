import type { RoomTypeCode } from '../types/room-type-code.type.ts';

/** Every code of the master data for room types. */
export const ROOM_TYPE_CODES: Readonly<Record<RoomTypeCode, true>> = {
    SINGLE: true,
    DOUBLE: true,
    SUITE: true,
};
