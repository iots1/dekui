import type { IContract } from '../models/contract.model.ts';

/** A draft has not been signed, so there is nothing to scan yet. */
export const canHoldScan = ({ status }: Pick<IContract, 'status'>): boolean => status !== 'DRAFT';
