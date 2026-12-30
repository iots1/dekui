import type { ILocalizedText } from '@dekui/desktop-shell';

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
