import type { FormCheck, IOption } from '@dekui/desktop-shell';

import type { IEndingInput } from '../../domain/interfaces/ending-input.interface.ts';

export interface IContractEndingOptions {
    values: Partial<IEndingInput>;
    reasons: IOption[];
    check: FormCheck<IEndingInput>;
}
