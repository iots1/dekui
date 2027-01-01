import type { ILocalizedText } from '@dekui/desktop-shell';

import type { IRoom } from '../models/room.model.ts';
import type { RoomState } from '../types/room-state.type.ts';
import type { StayPhase } from '../types/stay-phase.type.ts';

/** A room as the plan shows it today. */
export interface IRoomToday {
    room: IRoom;
    state: RoomState;
    /** Null when nobody is in the room or due today. */
    stay: StayPhase | null;
    guest: ILocalizedText | undefined;
}
