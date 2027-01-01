import type { IAppWindow } from '../../../core/interfaces/app-window.interface.ts';
import type { Bounds } from '../../domain/types/bounds.type.ts';
import type { IWindowView } from '../../view/interfaces/window-view.interface.ts';

export interface IManagedWindow extends IAppWindow {
    readonly path: string;
    readonly view: IWindowView;
    space: number;
    bounds: Bounds;
    isMaximized: boolean;
    isMinimized: boolean;
    depth: number;
    lastFocus: HTMLElement | null;
    /** Tells the page that the window is gone. */
    readonly closePage: () => void;
}
