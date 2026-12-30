import type { ILocalizedText } from '@dekui/desktop-shell';

export interface IGuest {
    id: string;
    name: ILocalizedText;
    phone: string;
    email: string | null;
    /** Where they live, as a rental contract states it. */
    address: string | null;
}
