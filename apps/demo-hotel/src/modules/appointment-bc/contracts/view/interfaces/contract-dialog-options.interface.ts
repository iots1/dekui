import type { FormCheck, Option } from '@dekui/desktop-shell';

import type { IContractTerms } from '../../domain/interfaces/contract-terms.interface.ts';

export interface IContractDialogOptions {
    title: string;
    values: Partial<IContractTerms>;
    guests: Option[];
    rooms: Option[];
    check: FormCheck<IContractTerms>;
}
