import type { IPoint } from '../../../widgets/interfaces/point.interface.ts';
import type { ICell } from '../../domain/interfaces/cell.interface.ts';
import type { IDesktopShortcut } from '../../domain/interfaces/desktop-shortcut.interface.ts';
import type { ISpot } from '../../domain/interfaces/spot.interface.ts';
import type { DesktopItem } from '../../domain/types/desktop-item.type.ts';
import type { Direction } from '../../domain/types/direction.type.ts';

export interface IDesktopCallbacks {
    more: () => void;
    dockMenu: (shortcut: IDesktopShortcut, at: IPoint) => void;
    unpin: (key: string) => void;
    dockSettings: () => void;
    dockBackground: (at: IPoint) => void;
    hidePanel: (id: string) => void;
    placePanel: (id: string, spot: ISpot) => void;
    returnPanel: (id: string) => void;
    panelMenu: (id: string, at: IPoint) => void;
    open: (shortcut: IDesktopShortcut) => void;
    nudge: (key: string, direction: Direction) => void;
    move: (key: string, cell: ICell) => void;
    add: (shortcut: IDesktopShortcut, cell: ICell) => void;
    remove: (key: string) => void;
    iconMenu: (item: DesktopItem, at: IPoint) => void;
    /** Right-click on the desktop itself. */
    menu: (at: IPoint) => void;
    /** A picture for the wallpaper. */
    image: (file: File) => void;
    resize: () => void;
    search: () => void;
    window: (id: string) => void;
}
