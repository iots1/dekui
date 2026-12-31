import { guardOf, isLocalizedText, isText, nullOr, type Guard } from '@dekui/desktop-shell';

import { PHONE_KEYWORD_PATTERN } from './constants/phone-search.constants.ts';
import type { IGuestDraft } from './interfaces/guest-draft.interface.ts';
import type { IGuest } from './interfaces/guest.interface.ts';

const orNull = (text: string | null | undefined): string | null => {
    const trimmed = (text ?? '').trim();
    return trimmed === '' ? null : trimmed;
};

export const toGuestDraft = (values: Partial<IGuestDraft>): IGuestDraft => ({
    name_th: (values.name_th ?? '').trim(),
    name_en: orNull(values.name_en),
    phone: (values.phone ?? '').trim(),
    email: orNull(values.email),
    address: orNull(values.address),
});

/** Back to the columns, to edit. */
export const toGuestForm = ({ name, phone, email, address }: IGuest): IGuestDraft => ({
    name_th: name.th ?? '',
    name_en: name.en,
    phone,
    email,
    address,
});

const digits = (text: string): string => text.replace(/\D/g, '');

export const isPhoneKeyword = (keyword: string): boolean => PHONE_KEYWORD_PATTERN.test(keyword);

/** By name in either language, by e-mail, or by the digits of a phone number. */
export function searchGuests(rows: IGuest[], keyword = ''): IGuest[] {
    const needle = keyword.trim().toLowerCase();
    if (needle === '') return rows;
    const number = isPhoneKeyword(needle) ? digits(needle) : '';
    return rows.filter(
        ({ name, email, phone }) =>
            [name.th, name.en, email].some(
                (text) => text?.toLowerCase().includes(needle) === true,
            ) ||
            (number !== '' && digits(phone).includes(number)),
    );
}

export const isGuest: Guard<IGuest> = guardOf<IGuest>({
    id: isText,
    name: isLocalizedText,
    phone: isText,
    email: nullOr(isText),
    address: nullOr(isText),
});
