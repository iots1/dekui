import type { Params } from '../types/params.type.ts';
import type { IAppWindow } from './app-window.interface.ts';

export interface IWorkspace {
    /**
     * The window of that route, brought to the front or opened. Null when the user may not open it,
     * which they are told.
     */
    open(route: string, params?: Params): IAppWindow | null;
    close(win?: IAppWindow | null): Promise<void>;
    /** The window stays as it is when the user may not open the route, which they are told. */
    replace(win: IAppWindow, route: string, params?: Params): void;
}
