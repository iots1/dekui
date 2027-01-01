/** The `save` of the form of a contract. A new one takes the next number of the year it is made in. */
import type { FormSave } from '@dekui/desktop-shell';

import type { IContractTerms } from '../domain/interfaces/contract-terms.interface.ts';
import type { IContract } from '../domain/models/contract.model.ts';
import type { ContractDraft } from '../domain/types/contract-draft.type.ts';
import { nextNumber } from '../domain/usecases/contract-number.usecase.ts';
import { isContractTerms } from '../domain/usecases/terms.usecase.ts';
import type { ITermsSaveDeps } from './interfaces/terms-save-deps.interface.ts';

export function createTermsSave({
    contracts,
    today,
    contract,
}: ITermsSaveDeps): FormSave<IContractTerms, IContract> {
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
