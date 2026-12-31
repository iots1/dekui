import type { ContractDraft } from '../../domain/types/contract-draft.type.ts';
import type { Contract } from '../../domain/types/contract.type.ts';

/** What saving the form of a contract asks. */
export interface ITermsSaveDeps {
    contracts: {
        findNumberedIn: (year: string) => Promise<Contract[]>;
        save: (draft: ContractDraft, id?: string) => Promise<Contract>;
    };
    today: string;
    /** The draft being edited; a new contract has none. */
    contract: Contract | undefined;
}
