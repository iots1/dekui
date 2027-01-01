import type { IGuest } from '../models/guest.model.ts';

/** A guest to be written, before the server gives it an id. */
export interface IGuestDraft extends Omit<IGuest, 'id'> {}
