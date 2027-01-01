import type { IGuestName } from '../../../../guest-bc/guests/domain/models/guest-name.model.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/models/room.model.ts';

/** What the form of a contract is opened with. */
export interface ITermsChoices {
    /** The tenant the contract names. */
    tenant: IGuestName | undefined;
    rooms: IRoom[];
}
