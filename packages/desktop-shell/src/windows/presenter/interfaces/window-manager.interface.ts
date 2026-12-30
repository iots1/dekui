import type { IAppWindow } from '../../../core/interfaces/app-window.interface.ts';
import type { IWorkspace } from '../../../core/interfaces/workspace.interface.ts';
import type { IWindowEntry } from '../../domain/interfaces/window-entry.interface.ts';
import type { Adjustment } from '../../domain/types/adjustment.type.ts';
import type { Side } from '../../domain/types/side.type.ts';
import type { IAdjuster } from './adjuster.interface.ts';
import type { IFocusOptions } from './focus-options.interface.ts';

/** What the shell can do with windows, besides what a page can. */
export interface IWindowManager extends IWorkspace {
    /** The window that has the keyboard, or null when the desktop does. */
    readonly active: (IAppWindow & { readonly space: number }) | null;
    /** The current workspace. */
    readonly space: number;
    /** Every open window, in opening order. */
    readonly list: IWindowEntry[];
    minimize: () => void;
    toggleMaximize: () => void;
    snap: (side: Side) => void;
    /**
     * Starts moving or resizing the active window in steps; null when the desktop is active.
     * `undo` puts it back where it was.
     */
    adjust: (kind: Adjustment) => IAdjuster | null;
    /** Sends the active window there. */
    moveToSpace: (index: number) => void;
    switchSpace: (index: number) => void;
    focusDesktop: (options?: IFocusOptions) => void;
    toggleDesktop: () => void;
    activateIndex: (index: number) => void;
    focusWindow: (id: string) => void;
    openPath: (path: string) => void;
    refreshTitles: () => void;
    hasDirty: () => boolean;
    /** Keep every window reachable after the browser window changes size. */
    fit: () => void;
}
