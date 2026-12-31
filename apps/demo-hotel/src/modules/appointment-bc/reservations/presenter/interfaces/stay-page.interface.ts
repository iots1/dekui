import type { IPagedRows } from '@dekui/desktop-shell';

import type { IReservationRow } from '../../view/interfaces/reservation-row.interface.ts';
import type { IStayData } from './stay-data.interface.ts';

/** A page of the list, and what its actions work on. */
export interface IStayPage extends IPagedRows<IReservationRow> {
    data: IStayData;
    /** More guests are named so than were searched. */
    isCut: boolean;
}
