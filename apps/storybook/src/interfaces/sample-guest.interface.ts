import type { ILocalizedText } from '../../../../packages/desktop-shell/src/i18n/interfaces/localized-text.interface.ts';

/** Made-up guests, in the shape the API sends them. */
export interface ISampleGuest {
    id: string;
    name: ILocalizedText;
    phone: string;
}
