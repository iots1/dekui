import type { Params } from '../types/params.type.ts';
import type { IAppWindow } from './app-window.interface.ts';

export interface IWorkspace {
    /** The window of that route, brought to the front or opened. */
    open(route: string, params?: Params): IAppWindow;
    close(win?: IAppWindow | null): Promise<void>;
    replace(win: IAppWindow, route: string, params?: Params): void;
}
