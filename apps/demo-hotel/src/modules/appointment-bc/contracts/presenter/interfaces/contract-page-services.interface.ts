import type { IPagedRows } from '@dekui/desktop-shell';

import type { IGuestName } from '../../../../guest-bc/guests/domain/interfaces/guest-name.interface.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { ContractService } from '../../api/contract.service.ts';

/** What reading a page of the list asks. */
export interface IContractPageServices {
    contracts: Pick<ContractService, 'findListPage'>;
    guests: {
        findByName: (keyword: string) => Promise<IPagedRows<IGuestName>>;
        findNamesByIds: (ids: string[]) => Promise<IGuestName[]>;
    };
    rooms: { findAll: () => Promise<IRoom[]> };
}
