import type { IDataGrid } from '@dekui/desktop-shell';

import type { IShownPage } from '../../../../../shared/view/interfaces/shown-page.interface.ts';
import type { IContractRow } from './contract-row.interface.ts';

export interface IContractsView {
    el: HTMLElement;
    grid: IDataGrid<IContractRow>;
    readonly keyword: string;
    focus: () => void;
    show: (rows: IContractRow[], shown: IShownPage) => void;
}
