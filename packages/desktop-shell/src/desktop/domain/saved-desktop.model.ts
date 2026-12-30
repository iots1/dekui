import { dockSettings, type DockSettings } from './dock.model.ts';
import { panelSpots, type Spots } from './panels.model.ts';
import type { DesktopItem } from './shortcuts.model.ts';

/** One of the wallpapers on offer, or a picture of the user's own as a data URL. */
export interface Wallpaper {
    preset?: string;
    image?: string;
}

/** A user's desktop as it is kept. What is null has never been changed by the user. */
export interface SavedDesktop {
    items: DesktopItem[] | null;
    wallpaper: Wallpaper | null;
    dock: string[] | null;
    hiddenPanels: string[];
    dock_style: DockSettings;
    panel_spots: Spots;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const recordOf = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {});

const keysOf = (value: unknown): string[] | null =>
    Array.isArray(value) ? value.filter((key) => typeof key === 'string') : null;

/** What every version has saved for an icon; the rest is optional. */
const isItem = (value: unknown): value is DesktopItem =>
    isRecord(value) &&
    typeof value['key'] === 'string' &&
    typeof value['title'] === 'string' &&
    typeof value['mark'] === 'string' &&
    Number.isFinite(value['col']) &&
    Number.isFinite(value['row']);

function wallpaperOf(value: unknown): Wallpaper | null {
    if (!isRecord(value)) return null;
    const { preset, image } = value;
    if (typeof preset === 'string') return { preset };
    return typeof image === 'string' ? { image } : null;
}

/** Reads what an older version, or a broken save, left behind; null when it is no desktop. */
export function savedDesktop(saved: unknown): SavedDesktop | null {
    if (!isRecord(saved)) return null;
    const items: unknown = saved['items'];
    return {
        items: Array.isArray(items) ? items.filter(isItem) : null,
        wallpaper: wallpaperOf(saved['wallpaper']),
        dock: keysOf(saved['dock']),
        hiddenPanels: keysOf(saved['hiddenPanels']) ?? [],
        dock_style: dockSettings(recordOf(saved['dock_style'])),
        panel_spots: panelSpots(recordOf(saved['panel_spots'])),
    };
}
