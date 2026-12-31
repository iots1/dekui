/** A keyboard that is being held. */
export interface IHold {
    /** Resolves when the hold ends, which before `release` is the user giving up. */
    ended: Promise<unknown>;
    release: () => void;
}
