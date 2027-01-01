import type { IGuest } from '../../domain/models/guest.model.ts';

/** A guest as the server takes it: a column for each language. */
export interface IGuestWriteDTO extends Omit<IGuest, 'id' | 'name'> {
    name_th: string;
    name_en: string | null;
}
