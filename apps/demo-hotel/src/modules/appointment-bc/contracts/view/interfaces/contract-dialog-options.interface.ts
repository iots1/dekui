import type { FormCheck, ILookupItem, IOption } from '@dekui/desktop-shell';

import type { IContractTerms } from '../../domain/interfaces/contract-terms.interface.ts';

export interface IContractDialogOptions {
    title: string;
    values: Partial<IContractTerms>;
    /** The guests named by what is typed. */
    findTenants: (keyword: string) => Promise<ILookupItem[]>;
    /** The tenant the contract names. */
    tenant: ILookupItem | undefined;
    rooms: IOption[];
    check: FormCheck<IContractTerms>;
}
