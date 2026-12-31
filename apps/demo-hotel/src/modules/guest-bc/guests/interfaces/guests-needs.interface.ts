import type { IGuestStays } from './guest-stays.interface.ts';

/** Services this module uses and `src/operations/` provides. */
export interface IGuestsNeeds {
    guestStays: IGuestStays;
}
