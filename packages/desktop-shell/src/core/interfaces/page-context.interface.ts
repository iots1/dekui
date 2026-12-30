import type { Params } from '../types/params.type.ts';
import type { IAppWindow } from './app-window.interface.ts';
import type { IApp } from './app.interface.ts';

/** The application, as one page in its window sees it. */
export interface IPageContext extends IApp {
    params: Params;
    win: IAppWindow;
    isActive: () => boolean;
    setTitle: (title: string) => void;
    /** Call when dirty state or available shortcuts change. */
    refresh: () => void;
}
