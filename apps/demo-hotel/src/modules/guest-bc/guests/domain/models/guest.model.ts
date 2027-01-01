import {
    guardOf,
    isLocalizedText,
    isText,
    nullOr,
    type Guard,
    type ILocalizedText,
} from '@dekui/desktop-shell';

export interface IGuest {
    id: string;
    name: ILocalizedText;
    phone: string;
    email: string | null;
    /** Where they live, as a rental contract states it. */
    address: string | null;
}

export const isGuest: Guard<IGuest> = guardOf<IGuest>({
    id: isText,
    name: isLocalizedText,
    phone: isText,
    email: nullOr(isText),
    address: nullOr(isText),
});
