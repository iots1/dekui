import type { StayView } from '../../domain/types/stay-view.type.ts';
import type { IStayScope } from './stay-scope.interface.ts';

/** Which stays a page of the list is of. */
export interface IStayPageScope extends IStayScope {
    view: StayView;
    today: string;
}
