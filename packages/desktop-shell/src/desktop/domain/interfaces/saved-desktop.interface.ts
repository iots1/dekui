import type { DesktopItem } from '../types/desktop-item.type.ts';
import type { Spots } from '../types/spots.type.ts';
import type { IDockSettings } from './dock-settings.interface.ts';
import type { IWallpaper } from './wallpaper.interface.ts';

/** A user's desktop as it is kept. What is null has never been changed by the user. */
export interface ISavedDesktop {
    items: DesktopItem[] | null;
    wallpaper: IWallpaper | null;
    dock: string[] | null;
    hiddenPanels: string[];
    dock_style: IDockSettings;
    panel_spots: Spots;
}
