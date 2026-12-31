/** The `save` of the form of a contract. A new one takes the next number of the year it is made in. */
import type { FormSave } from '@dekui/desktop-shell';

import { isContractTerms, nextNumber } from '../domain/contract.model.ts';
import type { IContractTerms } from '../domain/interfaces/contract-terms.interface.ts';
import type { ContractDraft } from '../domain/types/contract-draft.type.ts';
import type { Contract } from '../domain/types/contract.type.ts';
import type { ITermsSaveDeps } from './interfaces/terms-save-deps.interface.ts';

export function createTermsSave({
    contracts,
    today,
    contract,
}: ITermsSaveDeps): FormSave<IContractTerms, Contract> {
    return async (values) => {
        if (!isContractTerms(values)) return null;
        const year = today.slice(0, 4);
        const draft: ContractDraft = {
            ...values,
            contract_number:
                contract?.contract_number ?? nextNumber(await contracts.findNumberedIn(year), year),
            status: 'DRAFT',
        };
        return contracts.save(draft, contract?.id);
    };
}
