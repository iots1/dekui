import { guardOf, isNumber } from '../../utils/guard.util.ts';
import { isRecord } from '../../utils/object.util.ts';
import type { Guard } from '../../utils/types/guard.type.ts';
import { WALLPAPER_IMAGE } from './constants/wallpaper.constants.ts';
import { dockSettings } from './dock.model.ts';
import type { ICell } from './interfaces/cell.interface.ts';
import type { ISavedDesktop } from './interfaces/saved-desktop.interface.ts';
import type { IWallpaper } from './interfaces/wallpaper.interface.ts';
import { panelSpots } from './panels.model.ts';
import { isShortcut } from './shortcuts.model.ts';
import type { DesktopItem } from './types/desktop-item.type.ts';

const recordOf = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {});

const keysOf = (value: unknown): string[] | null =>
    Array.isArray(value) ? value.filter((key) => typeof key === 'string') : null;

const isCell: Guard<ICell> = guardOf<ICell>({ col: isNumber, row: isNumber });

/** An icon is a shortcut in a cell. */
const isItem = (value: unknown): value is DesktopItem => isShortcut(value) && isCell(value);

function wallpaperOf(value: unknown): IWallpaper | null {
    if (!isRecord(value)) return null;
    const { preset, image } = value;
    if (typeof preset === 'string') return { preset };
    return typeof image === 'string' && WALLPAPER_IMAGE.test(image) ? { image } : null;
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
