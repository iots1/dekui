import {
    guardOf,
    isLocalizedText,
    isNumber,
    isText,
    keyOf,
    type Guard,
} from '@dekui/desktop-shell';

import { DESK_REFUSAL_NAMES_ROOM } from './constants/desk-refusals.constants.ts';
import { ROOM_STATUSES } from './constants/room-status.constants.ts';
import { ROOM_TYPE_CODES } from './constants/room-type-code.constants.ts';
import type { IRoom } from './interfaces/room.interface.ts';
import type { DeskRefusal } from './types/desk-refusal.type.ts';

/** Floors from the ground up, rooms in number order. */
export function byFloor(rooms: IRoom[]): { floor: number; rooms: IRoom[] }[] {
    const floors = [...new Set(rooms.map((room) => room.floor))].sort((a, b) => a - b);
    return floors.map((floor) => ({
        floor,
        rooms: rooms
            .filter((room) => room.floor === floor)
            .sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true })),
    }));
}

export const isRoom: Guard<IRoom> = guardOf<IRoom>({
    id: isText,
    number: isText,
    floor: isNumber,
    type_code: keyOf(ROOM_TYPE_CODES),
    type: isLocalizedText,
    rate: isNumber,
    status: keyOf(ROOM_STATUSES),
});

const isDeskCode = guardOf<{ code: DeskRefusal['code'] }>({
    code: keyOf(DESK_REFUSAL_NAMES_ROOM),
});

export const isDeskRefusal = (value: unknown): value is DeskRefusal =>
    isDeskCode(value) &&
    (!DESK_REFUSAL_NAMES_ROOM[value.code] || ('room' in value && isText(value.room)));
