import type { IContractRow } from './contract-row.interface.ts';

export interface IContractsViewOptions {
    /** Whether to offer a button for a new contract. */
    canAdd: boolean;
    onFilter: () => void;
    onOpen: (row: IContractRow) => void;
    onAdd: () => void;
}
