import type { IRoom } from '../../../../property-bc/rooms/domain/interfaces/room.interface.ts';
import type { IReservation } from '../../../reservations/domain/interfaces/reservation.interface.ts';
import type { ReservationStatus } from '../../../reservations/domain/types/reservation-status.type.ts';
import type { IEnding } from '../../domain/interfaces/ending.interface.ts';
import type { ISettlement } from '../../domain/interfaces/settlement.interface.ts';
import type { Contract } from '../../domain/types/contract.type.ts';

/** What saving the form that ends a contract asks. */
export interface IEndingSaveDeps {
    contract: Contract;
    room: IRoom;
    today: string;
    reservations: {
        findById: (id: string) => Promise<IReservation | undefined>;
        findHoldingRoom: (roomId: string) => Promise<IReservation[]>;
        setStatus: (id: string, status: ReservationStatus) => Promise<unknown>;
        reschedule: (id: string, stay: IReservation) => Promise<unknown>;
    };
    contracts: { end: (id: string, ending: IEnding) => Promise<Contract> };
    /** Shows what it comes to. -> false when the contract is not to be ended yet. */
    confirm: (settlement: ISettlement) => Promise<boolean>;
}
