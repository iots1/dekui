/** The `save` of the form that ends a contract: ask again, then end it in one request. */
import { refusalIn, type FormSave } from '@dekui/desktop-shell';

import type { IEndingInput } from '../domain/interfaces/ending-input.interface.ts';
import type { IContract } from '../domain/models/contract.model.ts';
import { endContract, isContractEndRefusal, isEndedBy } from '../domain/usecases/ending.usecase.ts';
import type { IEndingSaveDeps } from './interfaces/ending-save-deps.interface.ts';
import { endingTextOf } from './refusal-text.util.ts';

/** Every field is asked for; what the dialog left out of the amounts is nothing. */
function inputOf(values: Partial<IEndingInput>): IEndingInput | null {
    const { ended_by, notice_date, move_out_date } = values;
    if (!isEndedBy(ended_by) || notice_date === undefined || move_out_date === undefined) {
        return null;
    }
    return {
        ended_by,
        notice_date,
        move_out_date,
        damage_amount: values.damage_amount ?? 0,
        unpaid_amount: values.unpaid_amount ?? 0,
        prepaid_rent: values.prepaid_rent ?? 0,
    };
}

export function createEndingSave({
    contract,
    today,
    contracts,
    confirm,
}: IEndingSaveDeps): FormSave<IEndingInput, IContract> {
    return async (values) => {
        const input = inputOf(values);
        if (input === null) return null;
        const outcome = endContract(contract, input, today);
        if (outcome.error !== undefined) throw new Error(endingTextOf(outcome.error));
        if (!(await confirm(outcome.result.settlement))) return null;
        try {
            return await contracts.end(contract.id, input);
        } catch (error) {
            const refusal = refusalIn(error, isContractEndRefusal);
            if (refusal === null) throw error;
            throw new Error(endingTextOf(refusal), { cause: error });
        }
    };
}
