import type { LocalizedText } from '@dekui/desktop-shell';

export interface Guest {
    id: string;
    name: LocalizedText;
    phone: string;
    email: string | null;
}

/** What is sent to the server: flat columns, one per language. */
export interface GuestDraft {
    name_th: string;
    name_en: string | null;
    phone: string;
    email: string | null;
}

const orNull = (text: string | null | undefined): string | null => {
    const trimmed = (text ?? '').trim();
    return trimmed === '' ? null : trimmed;
};

export const toGuestDraft = (values: Partial<GuestDraft>): GuestDraft => ({
    name_th: (values.name_th ?? '').trim(),
    name_en: orNull(values.name_en),
    phone: (values.phone ?? '').trim(),
    email: orNull(values.email),
});

/** Back to the columns, to edit. */
export const toGuestForm = ({ name, phone, email }: Guest): GuestDraft => ({
    name_th: name.th ?? '',
    name_en: name.en,
    phone,
    email,
});

const digits = (text: string): string => text.replace(/\D/g, '');

/** By name in either language, by e-mail, or by the digits of a phone number. */
export function searchGuests(rows: Guest[], keyword = ''): Guest[] {
    const needle = keyword.trim().toLowerCase();
    if (needle === '') return rows;
    const number = /^[\d\s+()-]+$/.test(needle) ? digits(needle) : '';
    return rows.filter(
        ({ name, email, phone }) =>
            [name.th, name.en, email].some(
                (text) => text?.toLowerCase().includes(needle) === true,
            ) ||
            (number !== '' && digits(phone).includes(number)),
    );
}
