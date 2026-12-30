/** A file kept with a contract: the scan of the signed paper. */
import type { Contract } from './types/contract.type.ts';

/** A draft has not been signed, so there is nothing to scan yet. */
export const canHoldScan = ({ status }: Pick<Contract, 'status'>): boolean => status !== 'DRAFT';
