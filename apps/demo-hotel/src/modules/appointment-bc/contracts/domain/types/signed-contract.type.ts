import type { IParties } from '../interfaces/parties.interface.ts';
import type { ContractDraft } from './contract-draft.type.ts';

/** What signing writes: the draft, the frozen parties and the day. */
export type SignedContract = ContractDraft & IParties & { signed_date: string };
