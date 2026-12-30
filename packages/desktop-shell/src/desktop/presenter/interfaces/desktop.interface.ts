import type { IBinding } from '../../../core/interfaces/binding.interface.ts';
import type { IPage } from '../../../core/interfaces/page.interface.ts';
import type { IPoint } from '../../../widgets/interfaces/point.interface.ts';
import type { IDesktopShortcut } from '../../domain/interfaces/desktop-shortcut.interface.ts';
import type { IDock } from '../../view/interfaces/dock.interface.ts';

/** The desktop is a page too: it has a keymap and takes the keyboard. */
export interface IDesktop extends IPage {
    dockEl: HTMLElement;
    keymap: IBinding[];
    focusDefault: () => void;
    onActivate: () => void;
    showWindows: IDock['showWindows'];
    slotOf: IDock['slotOf'];
    chooseWallpaper: () => void;
    openApps: () => void;
    managePanels: (at?: IPoint) => void;
    editDock: () => void;
    /** Lets any page put a record on the desktop. */
    pin: (shortcut: IDesktopShortcut) => void;
}
