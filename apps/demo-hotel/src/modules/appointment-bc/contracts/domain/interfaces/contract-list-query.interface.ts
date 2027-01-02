import type { IListQuery } from '@dekui/desktop-shell';

/** One page of the contracts list. */
export interface IContractListQuery extends IListQuery {
    /** The tenants and rooms that what was typed named. */
    guestIds: string[];
    roomIds: string[];
}
