import type { IDataGrid } from '@dekui/desktop-shell';

import type { IGuest } from '../../domain/interfaces/guest.interface.ts';

export interface IGuestsView {
    el: HTMLElement;
    grid: IDataGrid<IGuest>;
    readonly keyword: string;
    focus: () => void;
    show: (rows: IGuest[], options?: { shouldReset?: boolean }) => void;
}
