import type { IPagedRows } from '@dekui/desktop-shell';

import type { IGuest } from '../../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { ContractService } from '../../api/contract.service.ts';

/** What reading a page of the list asks. */
export interface IContractPageServices {
    contracts: Pick<ContractService, 'findListPage'>;
    guests: {
        findByName: (keyword: string) => Promise<IPagedRows<IGuest>>;
        findByIds: (ids: string[]) => Promise<IGuest[]>;
    };
    rooms: { findAll: () => Promise<IRoom[]> };
}
