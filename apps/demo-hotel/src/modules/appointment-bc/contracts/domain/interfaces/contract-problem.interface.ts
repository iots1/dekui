import type { TermsCode } from '../types/terms-code.type.ts';
import type { IContractTerms } from './contract-terms.interface.ts';

export interface IContractProblem {
    field: keyof IContractTerms;
    code: TermsCode;
}
