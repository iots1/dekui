/** A file kept with a contract: the scan of the signed paper. */
import type { Contract } from './contract.model.ts';

export interface ContractFile {
    id: string;
    contract_id: string;
    file_name: string;
    content_type: string;
    size: number;
}

/** A draft has not been signed, so there is nothing to scan yet. */
export const canHoldScan = ({ status }: Pick<Contract, 'status'>): boolean => status !== 'DRAFT';
