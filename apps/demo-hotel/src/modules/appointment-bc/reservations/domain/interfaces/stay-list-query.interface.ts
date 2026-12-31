import type { IListQuery } from '../../../../../shared/domain/interfaces/list-query.interface.ts';
import type { StayView } from '../types/stay-view.type.ts';
import type { IStayMatch } from './stay-match.interface.ts';

/** One page of the reservations list. */
export interface IStayListQuery extends Omit<IListQuery, 'search'> {
    view: StayView;
    today: string;
    /** Null when nothing was typed. */
    match: IStayMatch | null;
}
