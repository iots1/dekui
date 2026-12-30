import { assetUrl } from '@dekui/ui-framework/theme';

import { WALLPAPER_MAX_PX } from './constants/wallpaper.constants.ts';
import type { IWallpaperPreset } from './interfaces/wallpaper-preset.interface.ts';

export async function loadWallpapers(): Promise<IWallpaperPreset[]> {
    const response = await fetch(assetUrl('wallpapers.json'));
    if (!response.ok) throw new Error('wallpapers.json not found');
    // A file of this project, not something a user can change.
    return (await response.json()) as IWallpaperPreset[];
}

/** An image file -> a resized JPEG data URL. */
export async function readImage(file: File): Promise<string> {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, WALLPAPER_MAX_PX / Math.max(bitmap.width, bitmap.height));
    const canvas = new OffscreenCanvas(
        Math.round(bitmap.width * scale),
        Math.round(bitmap.height * scale),
    );
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('This browser cannot draw images');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (): void => {
            if (typeof reader.result === 'string') resolve(reader.result);
            else reject(new Error('The image was not read as a data URL'));
        };
        reader.onerror = (): void => reject(reader.error ?? new Error('The image cannot be read'));
        reader.readAsDataURL(blob);
    });
}
