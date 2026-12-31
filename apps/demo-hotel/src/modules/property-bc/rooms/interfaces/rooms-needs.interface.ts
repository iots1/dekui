import type { IRoomDesk } from './room-desk.interface.ts';

/** Services this module uses and `src/operations/` provides. */
export interface IRoomsNeeds {
    roomDesk: IRoomDesk;
}
