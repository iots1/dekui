import type { IGuest } from '../../../../guest-bc/guests/domain/models/guest.model.ts';
import type { IRoom } from '../../../../property-bc/rooms/domain/models/room.model.ts';
import type { IContract } from '../../domain/models/contract.model.ts';

/** One contract, with the tenant and the room it names. */
export interface ILeaseRecords {
    contract: IContract;
    guest: IGuest;
    room: IRoom;
}
