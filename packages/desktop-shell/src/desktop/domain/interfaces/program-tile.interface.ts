import type { IDesktopShortcut } from './desktop-shortcut.interface.ts';
import type { IProgram } from './program.interface.ts';

/** A program in the dock or the list of apps; `shortcut` is null when it is not in use yet. */
export interface IProgramTile<Link = IDesktopShortcut | null> {
    entry: IProgram;
    shortcut: Link;
}
