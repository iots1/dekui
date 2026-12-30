import type { IContractTerms } from '../../domain/interfaces/contract-terms.interface.ts';

/** What of the form the suggestion reads and writes. */
export interface IAmounts {
    values: () => Partial<IContractTerms>;
    fill: (name: 'deposit_amount' | 'advance_rent', value: number) => void;
}
