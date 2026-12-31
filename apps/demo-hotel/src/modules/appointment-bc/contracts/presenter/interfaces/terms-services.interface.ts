import type { IGuest } from '../../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';

/** What reading for the form of a contract asks. */
export interface ITermsServices {
    guests: { findByIds: (ids: string[]) => Promise<IGuest[]> };
    rooms: { findAll: () => Promise<IRoom[]> };
}
