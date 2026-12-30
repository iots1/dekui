import type { IGrid } from '../../domain/interfaces/grid.interface.ts';
import type { DesktopItem } from '../../domain/types/desktop-item.type.ts';
import type { Spots } from '../../domain/types/spots.type.ts';
import type { PanelData } from '../types/panel-data.type.ts';
import type { IDock } from './dock.interface.ts';
import type { IFoundRecord } from './found-record.interface.ts';

export interface IDesktopView {
    el: HTMLElement;
    dockEl: HTMLElement;
    query: () => string;
    showResults: (items: IFoundRecord[]) => void;
    showPanels: (list: PanelData[], spots: Spots) => void;
    showApps: IDock['showApps'];
    applyDock: IDock['apply'];
    showWindows: IDock['showWindows'];
    slotOf: IDock['slotOf'];
    showIcons: (items: DesktopItem[]) => void;
    gridSize: () => IGrid;
    /** Without a key, the icon that had the keyboard last. */
    focusIcon: (key?: string) => void;
    focusSearch: () => void;
    pickImage: () => void;
    /** A CSS background-image value, or null for the theme's own wallpaper. */
    setWallpaper: (image: string | null) => void;
}
