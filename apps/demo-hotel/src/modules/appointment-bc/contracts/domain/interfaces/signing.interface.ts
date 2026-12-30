import type { IReservationDraft } from '../../../reservations/domain/interfaces/reservation-draft.interface.ts';
import type { SignedContract } from '../types/signed-contract.type.ts';

export interface ISigning {
    contract: SignedContract;
    stay: IReservationDraft;
}
