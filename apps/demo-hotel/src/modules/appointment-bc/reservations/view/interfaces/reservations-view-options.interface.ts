import type { IPagedViewOptions } from '../../../../../shared/view/interfaces/paged-view-options.interface.ts';
import type { StayView } from '../../domain/types/stay-view.type.ts';
import type { IReservationRow } from './reservation-row.interface.ts';

export interface IReservationsViewOptions extends IPagedViewOptions {
    /** Whether to offer a button for a new reservation. */
    canAdd: boolean;
    filter: StayView;
    onOpen: (row: IReservationRow) => void;
    onAdd: () => void;
}
