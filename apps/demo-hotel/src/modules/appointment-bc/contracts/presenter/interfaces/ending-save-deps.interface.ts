import type { IEndingInput } from '../../domain/interfaces/ending-input.interface.ts';
import type { ISettlement } from '../../domain/interfaces/settlement.interface.ts';
import type { Contract } from '../../domain/types/contract.type.ts';

/** What saving the form that ends a contract asks. */
export interface IEndingSaveDeps {
    contract: Contract;
    today: string;
    contracts: { end: (id: string, input: IEndingInput) => Promise<Contract> };
    /** Shows what it comes to. -> false when the contract is not to be ended yet. */
    confirm: (settlement: ISettlement) => Promise<boolean>;
}
