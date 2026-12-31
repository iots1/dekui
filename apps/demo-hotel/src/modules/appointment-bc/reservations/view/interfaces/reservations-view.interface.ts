import type { IDataGrid } from '@dekui/desktop-shell';

import type { IShownPage } from '../../../../../shared/view/interfaces/shown-page.interface.ts';
import type { StayView } from '../../domain/types/stay-view.type.ts';
import type { IReservationRow } from './reservation-row.interface.ts';

export interface IReservationsView {
    el: HTMLElement;
    grid: IDataGrid<IReservationRow>;
    readonly keyword: string;
    readonly filter: StayView;
    focus: () => void;
    focusFilter: () => void;
    show: (rows: IReservationRow[], shown: IShownPage) => void;
}
