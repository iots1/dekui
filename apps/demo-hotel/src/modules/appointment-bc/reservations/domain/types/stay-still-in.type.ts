/** A check-out stopped half way: the room is left for cleaning, the stay is not checked out. */
export type StayStillIn = { code: 'STAY_STILL_IN'; room: string; cause: unknown };
