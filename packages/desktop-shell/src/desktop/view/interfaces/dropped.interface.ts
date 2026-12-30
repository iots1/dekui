import type { IDesktopShortcut } from '../../domain/interfaces/desktop-shortcut.interface.ts';

export interface IDropped {
    dockKey: string | null;
    shortcut: IDesktopShortcut | null;
    file: File | null;
}
