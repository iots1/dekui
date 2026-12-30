import type { ICell } from '../interfaces/cell.interface.ts';
import type { IDesktopShortcut } from '../interfaces/desktop-shortcut.interface.ts';

/** A shortcut in its cell on the desktop. */
export type DesktopItem = IDesktopShortcut & ICell;
