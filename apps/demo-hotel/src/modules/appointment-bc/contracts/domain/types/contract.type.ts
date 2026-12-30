import type { IEnding } from '../interfaces/ending.interface.ts';
import type { IParties } from '../interfaces/parties.interface.ts';
import type { ContractDraft } from './contract-draft.type.ts';

export type Contract = ContractDraft & { [Field in keyof IParties]: string | null } & {
    [Field in keyof IEnding]: IEnding[Field] | null;
} & {
    id: string;
    signed_date: string | null;
    reservation_id: string | null;
};
