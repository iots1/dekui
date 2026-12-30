import type { IContractTerms } from '../interfaces/contract-terms.interface.ts';
import type { ContractStatus } from './contract-status.type.ts';

export type ContractDraft = IContractTerms & {
    contract_number: string;
    status: ContractStatus;
};
