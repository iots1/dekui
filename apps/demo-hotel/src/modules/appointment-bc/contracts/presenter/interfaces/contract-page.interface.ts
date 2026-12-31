import type { IPagedRows } from '@dekui/desktop-shell';

import type { Contract } from '../../domain/types/contract.type.ts';
import type { IContractRow } from '../../view/interfaces/contract-row.interface.ts';

/** A page of the list, and the contracts its rows are of. */
export interface IContractPage extends IPagedRows<IContractRow> {
    contracts: Contract[];
    /** More guests are named so than were searched. */
    isCut: boolean;
}
