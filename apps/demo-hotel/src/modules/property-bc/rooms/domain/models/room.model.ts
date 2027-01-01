import {
    guardOf,
    isLocalizedText,
    isNumber,
    isText,
    keyOf,
    type Guard,
    type ILocalizedText,
} from '@dekui/desktop-shell';

import { ROOM_STATUSES } from '../constants/room-status.constants.ts';
import { ROOM_TYPE_CODES } from '../constants/room-type-code.constants.ts';
import type { RoomStatus } from '../types/room-status.type.ts';
import type { RoomTypeCode } from '../types/room-type-code.type.ts';

export interface IRoom {
    id: string;
    number: string;
    floor: number;
    /** Master data: the code, and its name in both languages. */
    type_code: RoomTypeCode;
    type: ILocalizedText;
    /** Per night. */
    rate: number;
    status: RoomStatus;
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
