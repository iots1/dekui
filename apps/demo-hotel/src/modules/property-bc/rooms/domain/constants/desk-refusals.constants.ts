import type { DeskRefusal } from '../types/desk-refusal.type.ts';

/** Every code the desk refuses with, and whether its words name the room. */
export const DESK_REFUSAL_NAMES_ROOM: Readonly<Record<DeskRefusal['code'], boolean>> = {
    CHECK_IN_NOT_BOOKED: false,
    NOT_DUE: false,
    STAY_ENDED: false,
    NOT_CHECKED_IN: false,
    ROOM_NOT_READY: true,
};
