import type { IContractRow } from './contract-row.interface.ts';

export interface IContractsViewOptions {
    onFilter: () => void;
    onOpen: (row: IContractRow) => void;
    onAdd: () => void;
}
