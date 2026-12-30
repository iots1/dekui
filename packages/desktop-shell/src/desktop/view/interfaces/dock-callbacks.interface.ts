import type { IPoint } from '../../../widgets/interfaces/point.interface.ts';
import type { IDesktopShortcut } from '../../domain/interfaces/desktop-shortcut.interface.ts';

export interface IDockCallbacks {
    onLaunch: (shortcut: IDesktopShortcut) => void;
    onMore: () => void;
    onMenu: (shortcut: IDesktopShortcut, at: IPoint) => void;
    onUnpin: (key: string) => void;
    onSettings: () => void;
    /** Right-click on the dock itself. */
    onBackground: (at: IPoint) => void;
    onWindow: (id: string) => void;
    /** A desktop icon was dropped on the bin. */
}
