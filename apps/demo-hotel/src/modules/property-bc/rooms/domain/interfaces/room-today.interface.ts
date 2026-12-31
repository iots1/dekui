import type { ILocalizedText } from '@dekui/desktop-shell';

import type { RoomState } from '../types/room-state.type.ts';
import type { StayPhase } from '../types/stay-phase.type.ts';
import type { IRoom } from './room.interface.ts';

/** A room as the plan shows it today. */
export interface IRoomToday {
    room: IRoom;
    state: RoomState;
    /** Null when nobody is in the room or due today. */
    stay: StayPhase | null;
    guest: ILocalizedText | undefined;
}
