import type { IGuestName } from '../../../../guest-bc/guests/domain/interfaces/guest-name.interface.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';

/** What reading for the form of a contract asks. */
export interface ITermsServices {
    guests: { findNamesByIds: (ids: string[]) => Promise<IGuestName[]> };
    rooms: { findAll: () => Promise<IRoom[]> };
}
