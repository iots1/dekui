import type { IDesktopShortcut } from '../../domain/interfaces/desktop-shortcut.interface.ts';

/** A record that can be opened, and dragged onto the desktop when it has a shortcut. */
export interface IFoundRecord {
    title: string;
    detail?: string;
    shortcut?: IDesktopShortcut;
    run: () => unknown;
}
