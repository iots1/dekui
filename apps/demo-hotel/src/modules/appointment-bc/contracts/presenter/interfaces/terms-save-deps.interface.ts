import type { IContract } from '../../domain/models/contract.model.ts';
import type { ContractDraft } from '../../domain/types/contract-draft.type.ts';

/** What saving the form of a contract asks. */
export interface ITermsSaveDeps {
    contracts: {
        findNumberedIn: (year: string) => Promise<IContract[]>;
        save: (draft: ContractDraft, id?: string) => Promise<IContract>;
    };
    today: string;
    /** The draft being edited; a new contract has none. */
    contract: IContract | undefined;
}
