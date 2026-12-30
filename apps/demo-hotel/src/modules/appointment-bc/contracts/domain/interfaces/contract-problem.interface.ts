import type { IContractTerms } from './contract-terms.interface.ts';

export interface IContractProblem {
    field: keyof IContractTerms;
    message: string;
}
