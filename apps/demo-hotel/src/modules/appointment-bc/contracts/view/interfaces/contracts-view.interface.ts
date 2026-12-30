import type { IDataGrid } from '@dekui/desktop-shell';

import type { IContractRow } from './contract-row.interface.ts';

export interface IContractsView {
    el: HTMLElement;
    grid: IDataGrid<IContractRow>;
    readonly keyword: string;
    focus: () => void;
    show: (rows: IContractRow[], options?: { shouldReset?: boolean }) => void;
}
