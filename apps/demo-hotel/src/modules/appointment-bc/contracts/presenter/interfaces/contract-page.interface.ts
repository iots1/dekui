import type { IPagedRows } from '@dekui/desktop-shell';

import type { IContract } from '../../domain/models/contract.model.ts';
import type { IContractRow } from '../../view/interfaces/contract-row.interface.ts';

/** A page of the list, and the contracts its rows are of. */
export interface IContractPage extends IPagedRows<IContractRow> {
    contracts: IContract[];
    /** More guests are named so than were searched. */
    isCut: boolean;
}
