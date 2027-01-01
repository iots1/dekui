import type { IDataGrid } from '@dekui/desktop-shell';

import type { IShownPage } from '../../../../../shared/view/interfaces/shown-page.interface.ts';
import type { IGuest } from '../../domain/models/guest.model.ts';

export interface IGuestsView {
    el: HTMLElement;
    grid: IDataGrid<IGuest>;
    readonly keyword: string;
    focus: () => void;
    show: (rows: IGuest[], shown: IShownPage) => void;
}
