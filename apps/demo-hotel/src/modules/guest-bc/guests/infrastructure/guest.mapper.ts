/** Between a guest and what the server takes. */
import type { IGuestDraft } from '../domain/interfaces/guest-draft.interface.ts';
import type { IGuestWriteDto } from './dto/guest-write.dto.ts';

export const toGuestWriteDto = ({ name, phone, email, address }: IGuestDraft): IGuestWriteDto => ({
    name_th: name.th ?? '',
    name_en: name.en,
    phone,
    email,
    address,
});
