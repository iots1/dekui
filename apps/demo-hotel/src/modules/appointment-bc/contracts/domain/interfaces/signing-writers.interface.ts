import type { IReservationDraft } from '../../../reservations/domain/interfaces/reservation-draft.interface.ts';
import type { SignedContract } from '../types/signed-contract.type.ts';

/** What signing writes through. */
export interface ISigningWriters {
    reservations: { create: (stay: IReservationDraft) => Promise<{ id: string }> };
    contracts: {
        saveSigned: (id: string, signed: SignedContract, reservationId: string) => Promise<unknown>;
    };
}
