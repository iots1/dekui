import type { IPagedViewOptions } from '../../../../../shared/view/interfaces/paged-view-options.interface.ts';
import type { IGuest } from '../../domain/interfaces/guest.interface.ts';

export interface IGuestsViewOptions extends IPagedViewOptions {
    /** Whether to offer a button for a new guest. */
    canAdd: boolean;
    onOpen: (row: IGuest) => void;
    onAdd: () => void;
}
