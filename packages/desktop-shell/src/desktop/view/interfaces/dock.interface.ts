import type { IWindowEntry } from '../../../windows/domain/interfaces/window-entry.interface.ts';
import type { IDesktopShortcut } from '../../domain/interfaces/desktop-shortcut.interface.ts';
import type { IDockSettings } from '../../domain/interfaces/dock-settings.interface.ts';
import type { IProgramTile } from '../../domain/interfaces/program-tile.interface.ts';

export interface IDock {
    /** For an icon dragged with the pointer, which raises no drag events on the bin. */
    isBinAt: (x: number, y: number) => boolean;
    markBin: (isOver: boolean) => void;
    el: HTMLElement;
    apply: (settings: IDockSettings) => void;
    /** Where a window's entry is on screen, or null. */
    slotOf: (id: string) => DOMRect | null;
    /** The programs in pinned order. */
    showApps: (apps: IProgramTile<IDesktopShortcut>[]) => void;
    showWindows: (list: IWindowEntry[]) => void;
}
