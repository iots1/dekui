/** Between what the dialog asks and what a guest is. */
import type { IGuestDraft } from '../interfaces/guest-draft.interface.ts';
import type { IGuestForm } from '../interfaces/guest-form.interface.ts';
import type { IGuest } from '../models/guest.model.ts';

const orNull = (text: string | null | undefined): string | null => {
    const trimmed = (text ?? '').trim();
    return trimmed === '' ? null : trimmed;
};

export const toGuestDraft = (values: Partial<IGuestForm>): IGuestDraft => ({
    name: { th: (values.name_th ?? '').trim(), en: orNull(values.name_en) },
    phone: (values.phone ?? '').trim(),
    email: orNull(values.email),
    address: orNull(values.address),
});

export const toGuestForm = ({ name, phone, email, address }: IGuest): IGuestForm => ({
    name_th: name.th ?? '',
    name_en: name.en,
    phone,
    email,
    address,
});
