import { dockSettings } from './dock.model.ts';
import type { ISavedDesktop } from './interfaces/saved-desktop.interface.ts';
import type { IWallpaper } from './interfaces/wallpaper.interface.ts';
import { panelSpots } from './panels.model.ts';
import type { DesktopItem } from './types/desktop-item.type.ts';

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

function wallpaperOf(value: unknown): IWallpaper | null {
    if (!isRecord(value)) return null;
    const { preset, image } = value;
    if (typeof preset === 'string') return { preset };
    return typeof image === 'string' ? { image } : null;
}

/** Reads what an older version, or a broken save, left behind; null when it is no desktop. */
export function savedDesktop(saved: unknown): ISavedDesktop | null {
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
