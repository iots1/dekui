import type { IGuest } from '../../../../guest-bc/guests/domain/interfaces/guest.interface.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';

/** What the form of a contract is opened with. */
export interface ITermsChoices {
    /** The tenant the contract names. */
    tenant: IGuest | undefined;
    rooms: IRoom[];
}
