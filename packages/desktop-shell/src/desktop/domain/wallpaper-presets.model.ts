import { guardOf, isLocalizedText, isText, listOf } from '../../utils/guard.util.ts';
import type { Guard } from '../../utils/types/guard.type.ts';
import type { IWallpaperPreset } from './interfaces/wallpaper-preset.interface.ts';

export const isWallpaperPresets: Guard<IWallpaperPreset[]> = listOf(
    guardOf<IWallpaperPreset>({ id: isText, label: isLocalizedText, image: isText }),
);
