import type { DataGrid } from '@dekui/desktop-shell';

import type { IGuest } from '../../domain/interfaces/guest.interface.ts';

export interface IGuestsView {
    el: HTMLElement;
    grid: DataGrid<IGuest>;
    readonly keyword: string;
    focus: () => void;
    show: (rows: IGuest[], options?: { reset?: boolean }) => void;
}
