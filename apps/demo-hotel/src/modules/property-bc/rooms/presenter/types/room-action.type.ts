/** Something the room plan offers to do with one room. */
export type RoomAction =
    | 'check-in'
    | 'check-out'
    | 'mark-ready'
    | 'mark-for-cleaning'
    | 'close-for-maintenance'
    | 'stays';
