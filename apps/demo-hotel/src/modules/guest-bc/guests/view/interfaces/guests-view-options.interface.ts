import type { IGuest } from '../../domain/interfaces/guest.interface.ts';

export interface IGuestsViewOptions {
    onFilter: () => void;
    onOpen: (row: IGuest) => void;
    onAdd: () => void;
}
