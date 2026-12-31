import type { IGuest } from '../../domain/interfaces/guest.interface.ts';

export interface IGuestsViewOptions {
    /** Whether to offer a button for a new guest. */
    canAdd: boolean;
    onFilter: () => void;
    onOpen: (row: IGuest) => void;
    onAdd: () => void;
}
