/** Between a guest and what the server takes. */
import type { IGuestDraft } from '../domain/interfaces/guest-draft.interface.ts';
import type { IGuestWriteDTO } from './dto/guest-write.dto.ts';

export const toGuestWriteDTO = ({ name, phone, email, address }: IGuestDraft): IGuestWriteDTO => ({
    name_th: name.th ?? '',
    name_en: name.en,
    phone,
    email,
    address,
});
