/** Why the desk refuses a check-in or a check-out. */
export type DeskRefusal =
    | { code: 'CHECK_IN_NOT_BOOKED' | 'NOT_DUE' | 'STAY_ENDED' | 'NOT_CHECKED_IN' }
    | { code: 'ROOM_NOT_READY'; room: string };
