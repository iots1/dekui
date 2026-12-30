import type { IPoint } from '../../../widgets/interfaces/point.interface.ts';
import type { IDesktopShortcut } from '../../domain/interfaces/desktop-shortcut.interface.ts';
import type { IProgramTile } from '../../domain/interfaces/program-tile.interface.ts';

export interface IAppsDialogOptions {
    apps: IProgramTile[];
    isPinned: (key: string) => boolean;
    onOpen: (shortcut: IDesktopShortcut) => void;
    /** `redraw` shows what the choice changed. */
    onOptions: (shortcut: IDesktopShortcut, at: IPoint, redraw: () => void) => void;
}
