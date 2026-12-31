import type { ILocalizedText } from '@dekui/desktop-shell';

/** Made-up guests, in the shape the API sends them. */
export interface ISampleGuest {
    id: string;
    name: ILocalizedText;
    phone: string;
}
