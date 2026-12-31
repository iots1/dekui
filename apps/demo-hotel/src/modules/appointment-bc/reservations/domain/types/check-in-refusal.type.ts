export type CheckInRefusal =
    | { code: 'CHECK_IN_NOT_BOOKED' | 'NOT_DUE' | 'STAY_ENDED' }
    | { code: 'ROOM_NOT_READY'; room: string };
