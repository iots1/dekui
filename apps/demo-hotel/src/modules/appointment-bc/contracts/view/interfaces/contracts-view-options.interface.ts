import type { IPagedViewOptions } from '../../../../../shared/view/interfaces/paged-view-options.interface.ts';
import type { IContractRow } from './contract-row.interface.ts';

export interface IContractsViewOptions extends IPagedViewOptions {
    /** Whether to offer a button for a new contract. */
    canAdd: boolean;
    onOpen: (row: IContractRow) => void;
    onAdd: () => void;
}
