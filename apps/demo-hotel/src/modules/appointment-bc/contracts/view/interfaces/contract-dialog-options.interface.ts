import type { FormCheck, IOption } from '@dekui/desktop-shell';

import type { IContractTerms } from '../../domain/interfaces/contract-terms.interface.ts';

export interface IContractDialogOptions {
    title: string;
    values: Partial<IContractTerms>;
    guests: IOption[];
    rooms: IOption[];
    check: FormCheck<IContractTerms>;
}
