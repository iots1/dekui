import type { ILocalizedText } from '../../../i18n/interfaces/localized-text.interface.ts';

/** One entry of assets/wallpapers.json; `image` is a CSS background-image. */
export interface IWallpaperPreset {
    id: string;
    label: ILocalizedText;
    image: string;
}
