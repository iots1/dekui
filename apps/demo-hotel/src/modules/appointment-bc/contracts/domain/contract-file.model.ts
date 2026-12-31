/** A file kept with a contract: the scan of the signed paper. */
import { guardOf, isNumber, isText, type Guard } from '@dekui/desktop-shell';

import type { IContractFile } from './interfaces/contract-file.interface.ts';
import type { Contract } from './types/contract.type.ts';

/** A draft has not been signed, so there is nothing to scan yet. */
export const canHoldScan = ({ status }: Pick<Contract, 'status'>): boolean => status !== 'DRAFT';

export const isContractFile: Guard<IContractFile> = guardOf<IContractFile>({
    id: isText,
    contract_id: isText,
    file_name: isText,
    content_type: isText,
    size: isNumber,
});
