import type { StayView } from '../../domain/types/stay-view.type.ts';
import type { IReservationRow } from './reservation-row.interface.ts';

export interface IReservationsViewOptions {
    filter: StayView;
    onFilter: () => void;
    onOpen: (row: IReservationRow) => void;
    onAdd: () => void;
}
