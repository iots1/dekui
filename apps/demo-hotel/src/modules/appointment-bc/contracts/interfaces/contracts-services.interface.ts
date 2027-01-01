import type { ContractFileRepository } from '../infrastructure/repositories/contract-file.repository.ts';
import type { ContractRepository } from '../infrastructure/repositories/contract.repository.ts';

export interface IContractsServices {
    contracts: ContractRepository;
    contractFiles: ContractFileRepository;
}
