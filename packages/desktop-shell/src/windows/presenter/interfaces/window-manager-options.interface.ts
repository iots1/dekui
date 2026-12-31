import type { IAppWindow } from '../../../core/interfaces/app-window.interface.ts';
import type { IPageContext } from '../../../core/interfaces/page-context.interface.ts';
import type { IRoute } from '../../../core/interfaces/route.interface.ts';
import type { Params } from '../../../core/types/params.type.ts';
import type { IScreenRect } from '../../domain/interfaces/screen-rect.interface.ts';
import type { IFocusOptions } from './focus-options.interface.ts';
import type { IWindowScreen } from './window-screen.interface.ts';

export interface IWindowManagerOptions {
    screen: IWindowScreen;
    routes: Map<string, IRoute>;
    canOpen: (route: IRoute) => boolean;
    /** Somebody asked for a route that `canOpen` refuses. */
    onRefused: (route: IRoute) => void;
    makeContext: (win: IAppWindow, params: Params) => IPageContext;
    onChange: () => void;
    /** The desktop got the keyboard. */
    onDesktop: (options: Required<IFocusOptions>) => void;
    /** The screen rect of a window's entry in the dock, or null. */
    dockSlot: (id: string) => IScreenRect | null;
}
