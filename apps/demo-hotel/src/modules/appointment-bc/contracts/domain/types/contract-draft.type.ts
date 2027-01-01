import type { IContractTerms } from '../interfaces/contract-terms.interface.ts';
import type { IContract } from '../models/contract.model.ts';

/** A contract to be written, before it is signed. */
export type ContractDraft = Pick<IContract, keyof IContractTerms | 'contract_number' | 'status'>;
